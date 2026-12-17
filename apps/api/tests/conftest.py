from collections.abc import Callable, Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any

import pytest
from alembic import command
from alembic.config import Config
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import Connection, Engine, create_engine, event, select
from sqlalchemy.orm import Session

from app.config import API_DIR, get_settings
from app.deps import SESSION_COOKIE, get_db, get_now
from app.main import create_app
from app.models import Food, User
from app.schemas.food_dataset import FoodDataset
from app.services.auth import create_access_token, password_hasher
from app.services.food_catalog import load_food_dataset, seed_food_catalog
from app.services.search import build_search_text

# Noon in Lima on the day the spec's examples use (spec 4.3).
SPEC_NOW = datetime(2026, 9, 24, 17, 0, tzinfo=UTC)
TEST_PASSWORD = "una clave larga"


@dataclass
class Clock:
    """Stands in for get_now; tests move `now` to change the user's day."""

    now: datetime = SPEC_NOW

    def __call__(self) -> datetime:
        return self.now


def upgrade_test_database(url: str) -> None:
    config = Config(str(API_DIR / "alembic.ini"))
    config.set_main_option("sqlalchemy.url", url.replace("%", "%%"))
    config.attributes["configure_logger"] = False
    command.upgrade(config, "head")


@contextmanager
def rolled_back_session(connection: Connection) -> Iterator[Session]:
    """A session whose changes are undone at the end, even if the code commits.

    On a connection that already holds a transaction it works inside a savepoint, so
    the data loaded by that outer transaction survives for the next test.
    """
    transaction = connection.begin_nested() if connection.in_transaction() else connection.begin()
    session = Session(bind=connection, join_transaction_mode="create_savepoint")
    try:
        yield session
    finally:
        session.close()
        transaction.rollback()


def app_with_session(session: Session, clock: Clock) -> FastAPI:
    application = create_app()
    application.dependency_overrides[get_db] = lambda: session
    application.dependency_overrides[get_now] = clock
    return application


def create_user(session: Session, password_hash: str, email: str) -> User:
    user = User(email=email, password_hash=password_hash, display_name="Arka")
    session.add(user)
    session.flush()
    return user


NOT_COPIED_FOOD_COLUMNS = {
    "id",
    "slug",
    "owner_id",
    "name",
    "aliases",
    "search_text",
    "created_at",
    "updated_at",
}


def create_user_food(session: Session, owner: User, name: str) -> Food:
    """A food owned by `owner`, copied from a dataset food without going through the API."""
    source = session.scalars(select(Food).where(Food.owner_id.is_(None)).limit(1)).one()
    values = {
        column.key: getattr(source, column.key)
        for column in Food.__table__.columns
        if column.key not in NOT_COPIED_FOOD_COLUMNS
    }
    food = Food(
        **values
        | {
            "owner_id": owner.id,
            "name": name,
            "search_text": build_search_text(name, []),
            "data_origin": "usuario",
        }
    )
    session.add(food)
    session.flush()
    return food


def count_selects(session: Session, request: Callable[[], object]) -> int:
    """SELECTs that `request` runs with nothing loaded beforehand, as in a real request."""
    session.expire_all()
    statements: list[str] = []
    connection = session.connection()

    def record(_conn: Any, _cursor: Any, statement: str, *_: Any) -> None:
        if statement.startswith("SELECT"):
            statements.append(statement)

    event.listen(connection, "before_cursor_execute", record)
    try:
        request()
    finally:
        event.remove(connection, "before_cursor_execute", record)
    return len(statements)


def log_in(client: TestClient, user: User) -> TestClient:
    client.cookies.set(SESSION_COOKIE, create_access_token(user.id))
    return client


@pytest.fixture(scope="session")
def db_engine() -> Iterator[Engine]:
    url = get_settings().database_url_test
    if not url:
        pytest.fail("Configura DATABASE_URL_TEST en el .env de la raíz para correr las pruebas.")
    upgrade_test_database(url)
    engine = create_engine(url, connect_args={"connect_timeout": 5})
    yield engine
    engine.dispose()


@pytest.fixture(scope="session")
def food_dataset() -> FoodDataset:
    return load_food_dataset(get_settings().foods_data_path)


@pytest.fixture
def db_session(db_engine: Engine) -> Iterator[Session]:
    with db_engine.connect() as connection, rolled_back_session(connection) as session:
        yield session


@pytest.fixture
def clock() -> Clock:
    return Clock()


@pytest.fixture(scope="session")
def test_password_hash() -> str:
    """Hashed once: argon2 is slow on purpose."""
    return password_hasher.hash(TEST_PASSWORD)


@pytest.fixture
def make_user(db_session: Session, test_password_hash: str) -> Callable[[str], User]:
    def make(email: str = "arka@correo.com") -> User:
        return create_user(db_session, test_password_hash, email)

    return make


@pytest.fixture
def user(make_user: Callable[[str], User]) -> User:
    return make_user("arka@correo.com")


@pytest.fixture
def app(db_session: Session, clock: Clock) -> FastAPI:
    return app_with_session(db_session, clock)


@pytest.fixture
def client(app: FastAPI) -> Iterator[TestClient]:
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def client_for(app: FastAPI) -> Iterator[Callable[[User], TestClient]]:
    """Makes a client already logged in as the given user."""
    clients: list[TestClient] = []

    def make(user: User) -> TestClient:
        test_client = TestClient(app)
        clients.append(test_client)
        return log_in(test_client, user)

    yield make
    for test_client in clients:
        test_client.close()


@pytest.fixture
def user_client(client_for: Callable[[User], TestClient], user: User) -> TestClient:
    return client_for(user)


@pytest.fixture(scope="module")
def catalog_connection(db_engine: Engine, food_dataset: FoodDataset) -> Iterator[Connection]:
    """A connection whose open transaction holds the whole dataset, loaded once per module."""
    with db_engine.connect() as connection:
        transaction = connection.begin()
        with Session(bind=connection, join_transaction_mode="create_savepoint") as session:
            seed_food_catalog(session, food_dataset)
            session.commit()
        try:
            yield connection
        finally:
            transaction.rollback()


@pytest.fixture
def catalog_session(catalog_connection: Connection) -> Iterator[Session]:
    with rolled_back_session(catalog_connection) as session:
        yield session


@pytest.fixture
def catalog_user(catalog_session: Session, test_password_hash: str) -> User:
    return create_user(catalog_session, test_password_hash, "arka@correo.com")


@pytest.fixture
def catalog_client(
    catalog_session: Session, catalog_user: User, clock: Clock
) -> Iterator[TestClient]:
    """Logged in, since the food endpoints need a session from phase 2 on."""
    with TestClient(app_with_session(catalog_session, clock)) as test_client:
        yield log_in(test_client, catalog_user)


@pytest.fixture
def other_client(
    catalog_session: Session, catalog_client: TestClient, test_password_hash: str
) -> Iterator[TestClient]:
    """A second user on the same catalog, to check that data stays with its owner."""
    other = create_user(catalog_session, test_password_hash, "beto@correo.com")
    with TestClient(catalog_client.app) as client:
        yield log_in(client, other)
