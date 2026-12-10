from collections.abc import Iterator
from contextlib import contextmanager

import pytest
from alembic import command
from alembic.config import Config
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import Connection, Engine, create_engine
from sqlalchemy.orm import Session

from app.config import API_DIR, get_settings
from app.deps import get_db
from app.main import create_app
from app.schemas.food_dataset import FoodDataset
from app.services.food_catalog import load_food_dataset, seed_food_catalog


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


def app_with_session(session: Session) -> FastAPI:
    application = create_app()
    application.dependency_overrides[get_db] = lambda: session
    return application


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
def app(db_session: Session) -> FastAPI:
    return app_with_session(db_session)


@pytest.fixture
def client(app: FastAPI) -> Iterator[TestClient]:
    with TestClient(app) as test_client:
        yield test_client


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
def catalog_client(catalog_session: Session) -> Iterator[TestClient]:
    with TestClient(app_with_session(catalog_session)) as test_client:
        yield test_client
