import { Component, type ErrorInfo, type ReactNode } from 'react';
import { View } from 'react-native';
import { AppText } from './AppText';
import { Button } from './Button';
import { IconSymbol } from './IconSymbol';
import { palette } from '../lib/theme';

type Props = { children: ReactNode };
type State = { error: Error | null };

/**
 * Last resort for a render that throws.
 *
 * Only migration failure was handled before, so any other render error left a
 * white screen with no way out — and on a journal, the natural assumption is
 * that the data is gone. This says otherwise and offers a retry, which is
 * enough for a transient error (a bad query result, a missing asset).
 *
 * Deliberately a class: `componentDidCatch` has no hook equivalent.
 *
 * It also uses the RAW palette rather than `useThemeColors()` and plain styles
 * rather than Tailwind classes. This has to render when the tree below it is
 * broken, and the theme is supplied by a provider inside that tree — reaching
 * for it here risks the fallback throwing too, which shows the user nothing at
 * all. Following the system scheme is close enough for a screen nobody should
 * ever see.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // No crash reporter in this app by design (no accounts, no network), so
    // the console is the only place this can go.
    console.error('Unhandled render error', error, info.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    const colors = palette.light;

    return (
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: 32,
          backgroundColor: colors.background,
        }}
      >
        <View
          style={{
            width: 56,
            height: 56,
            borderRadius: 28,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.dangerSoft,
            marginBottom: 16,
          }}
        >
          <IconSymbol name="alert-triangle" size={26} color={colors.danger} />
        </View>

        <AppText variant="title3" style={{ color: colors.text, textAlign: 'center' }}>
          Something went wrong
        </AppText>
        <AppText
          variant="footnote"
          style={{ color: colors.textMuted, textAlign: 'center', marginTop: 6 }}
        >
          Your moods are safe on this device — nothing has been deleted. Try again, or reopen the
          app.
        </AppText>
        <AppText
          variant="caption"
          style={{ color: colors.textFaint, textAlign: 'center', marginTop: 12 }}
        >
          {error.message}
        </AppText>

        <View style={{ marginTop: 24 }}>
          <Button title="Try again" leftIcon="rotate-ccw" onPress={() => this.setState({ error: null })} />
        </View>
      </View>
    );
  }
}
