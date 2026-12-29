import type { CategoryId } from '@aha/api';
import { useRouter } from 'expo-router';
import { useEffect, useEffectEvent, useRef, useState, type ComponentRef } from 'react';
import { AccessibilityInfo, Keyboard, KeyboardAvoidingView, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { failureText, listCategories, useRequest } from '../../api';
import { Button, CATEGORIES, Header, isAnything, MessageScreen, pickedKinds, Screen, stopLabel, Strip, Text, usePhoneLayout } from '../../components';
import { MAX_STOPS, usePlan } from '../../plan';
import { color, space } from '../../theme';
import { PriceField } from './PriceField';
import { LoadingTiles, OrderList, StopTiles } from './StopList';

export function ChooseScreen() {
  const goBack = useGoBack();
  const [load, setLoad] = useState(() => () => listCategories());
  const request = useRequest(load);

  if (request.status === 'failed') {
    return (
      <MessageScreen
        {...failureText(request.error, "We couldn't load the choices")}
        onBack={goBack}
        buttons={[{ label: 'Try again', onPress: request.retry }]}
      />
    );
  }

  if (request.status === 'loading') return <Choices offered={null} />;

  // Skips a category from a newer backend that this version has no name or picture for.
  const offered = request.data.map(({ category }) => category).filter((id) => Object.hasOwn(CATEGORIES, id));
  if (offered.length > 0) return <Choices offered={offered} />;

  return (
    <MessageScreen
      title="Nothing to choose from yet"
      body="AHA offers something to do once it knows at least 3 places for it. Everything you entered is kept."
      onBack={goBack}
      buttons={[{ label: 'Check again', onPress: () => setLoad(() => () => listCategories()) }]}
    />
  );
}

/** `offered` is null while it loads. The price can be typed meanwhile. */
function Choices({ offered }: { offered: CategoryId[] | null }) {
  const router = useRouter();
  const goBack = useGoBack();
  const insets = useSafeAreaInsets();
  const { isCompact } = usePhoneLayout();
  const { stops, groupProblem, outingsRequest, copyOf } = usePlan();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  // The price is the last thing on the screen, so the end shows both the field and its hint.
  const showPrice = () => scroll.current?.scrollToEnd();
  const isKeyboardOpen = useKeyboard(showPrice);

  const order = stops.map(stopLabel).join(', then ');
  useOrderAnnouncement(order);

  const blockedReason = findBlockedReason(offered, pickedKinds(stops)) ?? (outingsRequest ? null : 'Choose what you want to do');

  return (
    // The keyboard covers the home indicator, so the footer's space for it can go behind the keys.
    <KeyboardAvoidingView behavior="padding" keyboardVerticalOffset={-insets.bottom} style={styles.frame}>
      {/* `Screen` scrolls only its content for the keyboard, not the footer, so this has its own scroll view. */}
      <Screen
        scroll={false}
        header={<Header onBack={goBack} />}
        footer={
          groupProblem ? (
            <>
              <Text variant="support" weight="bold" style={styles.centred}>
                Someone in your group still needs a name or an area
              </Text>
              <Button label="Finish your group" onPress={() => router.dismissTo('/group')} />
            </>
          ) : (
            <>
              {blockedReason || isKeyboardOpen ? null : (
                <Text variant="support" weight="bold" style={styles.centred}>
                  {order}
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
        <ScrollView ref={scroll} contentInsetAdjustmentBehavior="never" keyboardShouldPersistTaps="handled">
          <View style={styles.words}>
            <Text variant="display" accessibilityRole="header" style={isCompact ? styles.compactTitle : styles.title}>
              What do you want to do?
            </Text>
            <Text color="inkMuted">
              {stops.length < MAX_STOPS
                ? `${isAnything(stops) ? 'Or pick' : 'Pick'} up to ${MAX_STOPS}, in the order you'll go.`
                : `That's ${MAX_STOPS}, the most. Tap one to remove it.`}
            </Text>
          </View>
          <View style={styles.content}>
            {copyOf ? <Strip text="You're changing a copy. The saved plan stays the same." /> : null}
            {offered ? <StopTiles offered={offered} /> : <LoadingTiles />}
            {offered && stops.length > 1 ? <OrderList /> : null}
            <View style={styles.price}>
              <PriceField onHintResize={showPrice} />
            </View>
          </View>
        </ScrollView>
      </Screen>
    </KeyboardAvoidingView>
  );
}

function useGoBack() {
  const router = useRouter();
  // Opened by a link, there is no screen to go back to.
  return () => (router.canGoBack() ? router.back() : router.replace('/group'));
}

function useKeyboard(onOpen: () => void): boolean {
  const [isOpen, setIsOpen] = useState(false);
  const opened = useEffectEvent(() => {
    setIsOpen(true);
    onOpen();
  });
  useEffect(() => {
    const listeners = [
      Keyboard.addListener('keyboardDidShow', () => opened()),
      Keyboard.addListener('keyboardDidHide', () => setIsOpen(false)),
    ];
    return () => listeners.forEach((listener) => listener.remove());
  }, []);
  return isOpen;
}

/** VoiceOver says the new order after a change, but not when the screen opens. */
function useOrderAnnouncement(order: string) {
  const lastOrder = useRef(order);
  useEffect(() => {
    if (order === lastOrder.current) return;
    lastOrder.current = order;
    AccessibilityInfo.announceForAccessibility(order || 'Nothing picked');
  }, [order]);
}

function findBlockedReason(offered: CategoryId[] | null, stops: CategoryId[]): string | null {
  if (!offered) return 'Loading the choices';
  const gone = stops.find((stop) => !offered.includes(stop));
  if (!gone) return null;
  const { label } = CATEGORIES[gone];
  return `${label} aren't available anymore. Tap ${label} to remove it`;
}

const styles = StyleSheet.create({
  frame: { flex: 1, backgroundColor: color.ground },
  words: { gap: 6, paddingHorizontal: space.edge, paddingTop: space.xs, paddingBottom: 14 },
  title: { fontSize: 28, lineHeight: 30, letterSpacing: -0.8 },
  compactTitle: { fontSize: 26, lineHeight: 28, letterSpacing: -0.8 },
  content: { gap: 10, paddingHorizontal: space.lg, paddingBottom: 14 },
  price: { paddingHorizontal: space.xs },
  centred: { textAlign: 'center' },
});
