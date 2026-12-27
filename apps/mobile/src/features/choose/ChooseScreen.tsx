import type { CategoryId } from '@aha/api';
import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { failureText, listCategories, useRequest } from '../../api';
import { Button, CATEGORIES, Header, Message, Screen, Text } from '../../components';
import { usePlan } from '../../plan';
import { color, size, space } from '../../theme';
import { ChoiceList } from './ChoiceList';
import { PriceLimit } from './PriceLimit';

const CATEGORY_IDS = Object.keys(CATEGORIES) as CategoryId[];

export function ChooseScreen() {
  const [load, setLoad] = useState(() => () => listCategories());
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

  // In the design's order. Skips a category from a newer backend that this version has no name or icon for.
  const offered = CATEGORY_IDS.filter((id) => request.data.some(({ category }) => category === id));
  if (offered.length > 0) return <Choices offered={offered} />;

  return (
    <Frame footer={<Button label="Check again" onPress={() => setLoad(() => () => listCategories())} />}>
      <Message
        icon="alert-circle-outline"
        title="Nothing to choose from yet"
        body="AHA offers something to do once it knows at least 3 places for it. Everything you entered is kept."
      />
    </Frame>
  );
}

/** `offered` is null while it loads. The price can be chosen meanwhile. */
function Choices({ offered }: { offered: CategoryId[] | null }) {
  const router = useRouter();
  const { category, setCategory, budget, setBudget, groupProblem } = usePlan();

  return (
    <Frame
      footer={
        groupProblem ? (
          <>
            <Text variant="support" weight="bold" color="person" style={styles.centred}>
              Someone in your group still needs a name or an area
            </Text>
            <Button label="Finish your group" onPress={() => router.dismissTo('/group')} />
          </>
        ) : (
          <Button
            label="Find 3 fair places"
            disabledReason={findBlockedReason(offered, category)}
            onPress={() => router.navigate('/results')}
          />
        )
      }
    >
      <View style={styles.content}>
        {offered ? (
          <ChoiceList offered={offered} chosen={category} onChoose={setCategory} />
        ) : (
          <View style={styles.loading}>
            <ActivityIndicator color={color.green} />
            <Text color="inkMuted">Checking what you can do</Text>
          </View>
        )}
        <PriceLimit chosen={budget} onChoose={setBudget} />
      </View>
    </Frame>
  );
}

function Frame({ children, footer }: { children: ReactNode; footer: ReactNode }) {
  const router = useRouter();
  // Opened by a link, there is no screen to go back to.
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/group'));
  return (
    <Screen header={<Header title="What do you want to do?" onBack={goBack} />} footer={footer}>
      {children}
    </Screen>
  );
}

function findBlockedReason(offered: CategoryId[] | null, chosen: CategoryId | null): string | null {
  if (!offered) return 'Loading the choices';
  if (!chosen) return 'Choose what you want to do';
  if (!offered.includes(chosen)) return `${CATEGORIES[chosen].label} aren't available anymore. Choose something else`;
  return null;
}

const LOADING_ROWS = 4;

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.lg, paddingTop: space.xs, paddingBottom: space.lg, gap: space.xl },
  centred: { textAlign: 'center' },
  // About as tall as the usual list, so the prices don't jump when it arrives.
  loading: {
    minHeight: LOADING_ROWS * size.choiceRow + (LOADING_ROWS - 1) * space.sm,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.md,
  },
});
