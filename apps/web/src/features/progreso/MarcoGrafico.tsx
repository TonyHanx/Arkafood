import { Component, type ReactNode, Suspense } from 'react';

import { secondaryButton } from '../../components/buttonStyles';
import { CHART_HEIGHT } from './chartStyles';
import { CHART_FAILED, LOADING_CHART, RELOAD } from './texts';

type Props = {
  children: ReactNode;
};

/**
 * Keeps the space of a chart while its code arrives, so nothing jumps. The drawing is hidden
 * from screen readers: the text and the table next to it say the same.
 */
export function MarcoGrafico({ children }: Props) {
  return (
    <LimiteGrafico>
      <div aria-hidden="true" className="mt-3 text-xs" style={{ height: CHART_HEIGHT }}>
        <Suspense fallback={<p className="text-sm text-ink-soft">{LOADING_CHART}</p>}>
          {children}
        </Suspense>
      </div>
    </LimiteGrafico>
  );
}

/**
 * A chart whose code did not arrive must not take the page down. It offers a reload and not
 * another try, because after an update of the app the old file no longer exists.
 */
class LimiteGrafico extends Component<Props, { hasFailed: boolean }> {
  override state = { hasFailed: false };

  static getDerivedStateFromError() {
    return { hasFailed: true };
  }

  override render() {
    if (!this.state.hasFailed) {
      return this.props.children;
    }
    return (
      <div role="alert" className="mt-3 border-y border-line py-4">
        <p>{CHART_FAILED}</p>
        <button
          type="button"
          className={`${secondaryButton} mt-3`}
          onClick={() => window.location.reload()}
        >
          {RELOAD}
        </button>
      </div>
    );
  }
}
