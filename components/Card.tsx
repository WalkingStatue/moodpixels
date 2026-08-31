import { View, ViewProps } from 'react-native';

type Props = ViewProps & {
  className?: string;
  children?: React.ReactNode;
};

/** Surface container: subtle border (visible in both themes) + soft shadow in light. */
export function Card({ className = '', children, ...rest }: Props) {
  return (
    <View
      className={`bg-surface border border-border rounded-xl shadow-sm shadow-black/5 ${className}`}
      {...rest}
    >
      {children}
    </View>
  );
}
