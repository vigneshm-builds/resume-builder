import { Component, lazy, Suspense, type ComponentType, type ReactNode } from 'react';
import { recover } from '../data/fresh';

/** A screen that is fetched when it is first opened */
export const screen = <P extends object>(load: () => Promise<ComponentType<P>>) => lazy(() => load()
  .catch(async problem => { if (await recover(true)) return new Promise<never>(() => undefined); throw problem; })
  .then(part => ({ default: part })));

class Catch extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="lost" role="alert"><h1>This screen did not open</h1>
        <p>Your saved work is safe on this device. Check your internet connection, then load the screen again.</p>
        <div className="actions"><button type="button" className="btn primary" onClick={() => location.reload()}>Load it again</button><a className="btn" href="#/">Go to the home page</a></div></main>
    );
  }
}

/** Keeps a problem in one screen from emptying the whole app. Give it a key for each screen. */
export const Screen = ({ children, opening = 'Opening…' }: { children: ReactNode; opening?: string }) => (
  <Catch><Suspense fallback={<div className="opening-screen" role="status"><span className="opening-page" aria-hidden="true" /><p>{opening}</p></div>}>{children}</Suspense></Catch>
);
