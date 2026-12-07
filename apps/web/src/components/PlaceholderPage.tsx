type PlaceholderPageProps = {
  title: string;
};

/** A screen that exists in the router but whose content arrives in a later phase. */
export function PlaceholderPage({ title }: PlaceholderPageProps) {
  return (
    <>
      <title>{`${title} · ArkaFood`}</title>
      <h1 className="headline text-2xl">{title}</h1>
    </>
  );
}
