import type { StopCategory } from '@aha/api';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { ActivityIndicator, Keyboard, KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { failureText, listStopCategories, useRequest } from '../../api';
import { Button, Header, Message, Screen, STOP_CATEGORIES, Text } from '../../components';
import { usePlan } from '../../plan';
import { color, size, space } from '../../theme';
import { PriceField } from './PriceField';
import { StopList } from './StopList';

type ScrollViewRef = ComponentRef<typeof ScrollView>;

export function ChooseScreen() {
  const [load, setLoad] = useState(() => () => listStopCategories());
  const request = useRequest(load);

  if (request.status === 'failed') {
    const { kind } = request.error;
    return (
      <Frame footer={<Button label="Try again" onPress={request.retry} />}>
        <Message
          icon={kind === 'offline' || kind === 'unreachable' ? 'wifi-off' : 'alert-circle-outline'}
          {...failureText(request.error, "We couldn't load the choices")}
        />
      </Frame>
    );
  }

  if (request.status === 'loading') return <Choices offered={null} />;

  // Skips a category from a newer backend that this version has no name or icon for.
  const offered = request.data.map(({ category }) => category).filter((id) => Object.hasOwn(STOP_CATEGORIES, id));
  if (offered.length > 0) return <Choices offered={offered} />;

  return (
    <Frame footer={<Button label="Check again" onPress={() => setLoad(() => () => listStopCategories())} />}>
      <Message
        icon="alert-circle-outline"
        title="Nothing to choose from yet"
        body="AHA offers something to do once it knows at least 3 places for it. Everything you entered is kept."
      />
    </Frame>
  );
}

/** `offered` is null while it loads. The price can be typed meanwhile. */
function Choices({ offered }: { offered: StopCategory[] | null }) {
  const router = useRouter();
  const { stops, groupProblem, outingsRequest } = usePlan();
  const scroll = useRef<ScrollViewRef>(null);
  // The price is the last thing on the screen, so the end shows both the field and its hint.
  const showPrice = () => scroll.current?.scrollToEnd();

  useEffect(() => {
    const listener = Keyboard.addListener('keyboardDidShow', showPrice);
    return () => listener.remove();
  }, []);

  const blockedReason = findBlockedReason(offered, stops) ?? (outingsRequest ? null : 'Choose what you want to do');

  return (
    <Frame
      scrollRef={scroll}
      footer={
        groupProblem ? (
          <>
            <Text variant="support" weight="bold" color="person" style={styles.centred}>
              Someone in your group still needs a name or an area
            </Text>
            <Button label="Finish your group" onPress={() => router.dismissTo('/group')} />
          </>
        ) : (
          <>
            {blockedReason ? null : (
              <Text variant="support" weight="bold" style={styles.centred}>
                {stops.map((stop) => STOP_CATEGORIES[stop].label).join(', then ')}
              </Text>
            )}
            <Button
              label={stops.length > 1 ? 'Find fair outings' : 'Find fair places'}
              disabledReason={blockedReason}
              onPress={() => {
                Keyboard.dismiss();
                router.navigate('/results');
              }}
            />
          </>
        )
      }
    >
      <View style={styles.content}>
        {offered ? (
          <StopList offered={offered} />
        ) : (
          <View style={styles.loading}>
            <ActivityIndicator color={color.green} />
            <Text color="inkMuted">Checking what you can do</Text>
          </View>
        )}
        <PriceField onHintResize={showPrice} />
      </View>
    </Frame>
  );
}

type FrameProps = { children: ReactNode; footer: ReactNode; scrollRef?: Ref<ScrollViewRef> };

/** Keeps the footer above the keyboard. `Screen` scrolls only its content for it, so this has its own scroll view. */
function Frame({ children, footer, scrollRef }: FrameProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  // Opened by a link, there is no screen to go back to.
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/group'));
  return (
    // The keyboard covers the home indicator, so the footer's space for it can go behind the keys.
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={-insets.bottom} style={styles.frame}>
      <Screen header={<Header title="What do you want to do?" onBack={goBack} />} footer={footer} scroll={false}>
        <ScrollView
          ref={scrollRef}
          contentInsetAdjustmentBehavior="never"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
        >
          {children}
        </ScrollView>
      </Screen>
    </KeyboardAvoidingView>
  );
}

function findBlockedReason(offered: StopCategory[] | null, stops: StopCategory[]): string | null {
  if (!offered) return 'Loading the choices';
  const gone = stops.find((stop) => !offered.includes(stop));
  if (!gone) return null;
  const { label } = STOP_CATEGORIES[gone];
  return `${label} aren't available anymore. Tap ${label} to remove it`;
}

const LOADING_ROWS = 6;

const styles = StyleSheet.create({
  frame: { flex: 1, backgroundColor: color.surface },
  scrollContent: { flexGrow: 1 },
  content: { paddingHorizontal: space.lg, paddingTop: space.xs, paddingBottom: space.lg, gap: space.sm },
  centred: { textAlign: 'center' },
  // About as tall as the usual list, so the price doesn't jump when it arrives.
  loading: {
    minHeight: LOADING_ROWS * (size.choiceRow + space.sm),
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.md,
  },
});
