import type { Area } from '@aha/api';
import { useState, type ReactElement } from 'react';
import { ActivityIndicator, FlatList, Modal, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { failureText, type ApiFailure, type RequestState } from '../../api';
import { Button, Face, Icon, IconButton, Link, Message, PressScale, PrivacyCover, Text, TextField, usePhoneLayout } from '../../components';
import type { Traveller } from '../../plan';
import { color, radius, size, space } from '../../theme';
import { searchAreas, suggestionLocation, suggestionTitle, type Suggestion } from './areaSearch';
import { LANDMARKS } from './landmarks';
import { isOrganizer, nameInSentence } from './names';

export type AreaSheetProps = {
  traveller: Traveller;
  /** The person's place in the plan, which picks their face. */
  index: number;
  areas: RequestState<Area[]>;
  /** Areas the other people in the plan start from. */
  areasInPlan: Area[];
  onChoose: (area: Area) => void;
  onRemove: () => void;
  onClose: () => void;
};

export function AreaSheet({ traveller, index, areas, areasInPlan, onChoose, onRemove, onClose }: AreaSheetProps) {
  const { isStacked } = usePhoneLayout();
  const who = nameInSentence(traveller);
  const heading = (
    <View style={styles.heading}>
      <View style={styles.top}>
        {isStacked ? null : <Face index={index} size={FACE_SIZE} />}
        <Text variant="title" accessibilityRole="header" style={styles.fill}>
          {isOrganizer(traveller) ? 'Where are you coming from?' : `Where is ${who} coming from?`}
        </Text>
        <IconButton icon="close" label="Close" onPress={onClose} />
      </View>
      {isOrganizer(traveller) ? null : (
        <View style={styles.remove}>
          <Link label={`Remove ${who} from the plan`} onPress={onRemove} />
        </View>
      )}
    </View>
  );

  return (
    <Modal animationType="slide" presentationStyle="pageSheet" allowSwipeDismissal onRequestClose={onClose}>
      <View style={styles.sheet}>
        {areas.status === 'done' ? (
          <AreaSearch
            heading={heading}
            areas={areas.data}
            areasInPlan={areasInPlan}
            chosenId={traveller.area?.id}
            onChoose={onChoose}
          />
        ) : (
          heading
        )}
        {areas.status === 'loading' ? <LoadingAreas /> : null}
        {areas.status === 'failed' ? <FailedAreas error={areas.error} onRetry={areas.retry} /> : null}
      </View>
      <PrivacyCover />
    </Modal>
  );
}

function LoadingAreas() {
  return (
    <View style={styles.loading}>
      <ActivityIndicator color={color.ink} />
      <Text color="inkMuted">Loading areas</Text>
    </View>
  );
}

function FailedAreas({ error, onRetry }: { error: ApiFailure; onRetry: () => void }) {
  const insets = useSafeAreaInsets();
  const isConnection = error.kind === 'offline' || error.kind === 'unreachable';
  return (
    <ScrollView contentContainerStyle={[styles.failed, { paddingBottom: insets.bottom + space.sm }]}>
      <Message
        icon={isConnection ? 'wifi-off' : 'alert-circle-outline'}
        {...failureText(error, "We couldn't load the areas")}
      />
      <View style={styles.retry}>
        <Button label="Try again" onPress={onRetry} />
      </View>
    </ScrollView>
  );
}

type AreaSearchProps = Pick<AreaSheetProps, 'areasInPlan' | 'onChoose'> & {
  heading: ReactElement;
  areas: Area[];
  chosenId?: string;
};

function AreaSearch({ heading, areas, areasInPlan, chosenId, onChoose }: AreaSearchProps) {
  const insets = useSafeAreaInsets();
  const { isStacked } = usePhoneLayout();
  const [query, setQuery] = useState('');
  const [isShowingAll, setIsShowingAll] = useState(false);
  const typed = query.trim();
  const matches = searchAreas(areas, LANDMARKS, typed);
  const hasMatches = matches.length > 0;
  const suggestions = isShowingAll ? matches : matches.slice(0, MAX_SUGGESTIONS);
  const [onlyMatch, ...otherMatches] = matches;

  const top = (
    <>
      {heading}
      <View style={styles.field}>
        <TextField
          label="Search areas"
          isLabelHidden
          prefix={<Icon name="magnify" />}
          clearLabel="Clear search"
          placeholder="Area, town or landmark"
          value={query}
          onChangeText={(text) => {
            setQuery(text);
            setIsShowingAll(false);
          }}
          onSubmitEditing={() => {
            if (onlyMatch && !otherMatches.length) onChoose(onlyMatch.area);
          }}
          submitBehavior="submit"
          autoFocus
          autoCorrect={false}
          autoComplete="off"
          returnKeyType="search"
          maxLength={MAX_QUERY_LENGTH}
        />
      </View>
    </>
  );

  return (
    <>
      {isStacked ? null : top}
      <FlatList
        data={hasMatches ? suggestions : areasInPlan.map((area): Suggestion => ({ area }))}
        keyExtractor={({ area, landmark = '' }) => `${area.id} ${landmark}`}
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom }]}
        ListHeaderComponent={
          <>
            {/* Large text would leave no room for the list, so everything scrolls. */}
            {isStacked ? top : null}
            {typed && !hasMatches ? (
              <Text style={styles.noMatch}>{`No area called “${typed}”. Try the town name.`}</Text>
            ) : null}
            {!hasMatches && areasInPlan.length > 0 ? (
              <Text variant="label" color="inkMuted" accessibilityRole="header" style={styles.inPlan}>
                Already in this plan
              </Text>
            ) : null}
          </>
        }
        renderItem={({ item }) => (
          <SuggestionRow suggestion={item} isChosen={item.area.id === chosenId} onPress={() => onChoose(item.area)} />
        )}
        ListFooterComponent={
          suggestions.length < matches.length ? (
            <View style={styles.showAll}>
              <Link label={`Show all ${matches.length}`} onPress={() => setIsShowingAll(true)} />
            </View>
          ) : undefined
        }
      />
    </>
  );
}

type SuggestionRowProps = { suggestion: Suggestion; isChosen: boolean; onPress: () => void };

function SuggestionRow({ suggestion, isChosen, onPress }: SuggestionRowProps) {
  const title = suggestionTitle(suggestion);
  const location = suggestionLocation(suggestion);
  return (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${location}`}
      accessibilityState={{ selected: isChosen }}
      onPress={onPress}
      style={[styles.row, isChosen && styles.rowChosen]}
      pressedStyle={styles.rowChosen}
    >
      <View style={styles.words}>
        <Text variant="name">{title}</Text>
        <Text variant="support" color="inkMuted">
          {location}
        </Text>
      </View>
      {isChosen ? <Icon name="check" /> : null}
    </PressScale>
  );
}

const FACE_SIZE = 44;
const ROW_PADDING = 10;
const MAX_QUERY_LENGTH = 60;
const MAX_SUGGESTIONS = 5;

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: color.ground },
  heading: { paddingHorizontal: space.edge, paddingTop: 18, paddingBottom: space.xs },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  fill: { flex: 1 },
  remove: { alignSelf: 'flex-start' },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md },
  failed: { flexGrow: 1 },
  retry: { paddingHorizontal: space.edge },
  field: { marginTop: space.xs, marginHorizontal: space.edge },
  noMatch: { paddingHorizontal: space.edge, paddingVertical: space.sm },
  inPlan: { paddingHorizontal: space.edge, paddingVertical: space.sm },
  list: { paddingTop: space.sm },
  showAll: { alignSelf: 'flex-start', paddingHorizontal: space.edge },
  // As low as a touch target can be, so that every suggestion fits above the keyboard.
  // The chosen row's colour starts 10 outside the words, which stay in line with the rest.
  row: {
    minHeight: size.minTouch,
    marginHorizontal: space.edge - ROW_PADDING,
    paddingHorizontal: ROW_PADDING,
    paddingVertical: 2,
    borderRadius: radius.field,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  // The location goes under the title when both don't fit on one line.
  words: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    columnGap: space.md,
  },
  rowChosen: { backgroundColor: color.paper },
});
