const ROOMS = [['templates', 'Templates'], ['portfolio', 'Portfolios'], ['code', 'Edit a website']] as const;
/** The same way round the app on every screen that is not an editor */
export const Top = ({ here = '' }: { here?: '' | typeof ROOMS[number][0] | 'licences' }) => (
  <header className="top wrap">
    {here ? <a className="brand" href="#/">Resume Builder</a> : <p className="brand">Resume Builder</p>}
    <nav aria-label="Main">{ROOMS.map(([id, name]) => <a key={id} href={`#/${id}`} aria-current={here === id ? 'page' : undefined}>{name}</a>)}</nav>
  </header>
);
export const Foot = ({ children }: { children?: React.ReactNode }) => (
  <footer><div className="wrap"><p className="brand">Resume Builder</p>
    <nav aria-label="More">{ROOMS.map(([id, name]) => <a key={id} href={`#/${id}`}>{name}</a>)}<a href="#/licences">Licences and credits</a></nav>
    {children}</div></footer>
);
