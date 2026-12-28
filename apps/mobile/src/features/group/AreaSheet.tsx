import type { Area } from '@aha/api';
import { useState, type ReactElement } from 'react';
import { ActivityIndicator, Modal, ScrollView, SectionList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { failureText, type ApiFailure, type RequestState } from '../../api';
import { Button, Face, Icon, IconButton, Link, Message, PressScale, Text, TextField, usePhoneLayout } from '../../components';
import type { Traveller } from '../../plan';
import { color, radius, size, space } from '../../theme';
import { areaLocation, searchAreas } from './areaSearch';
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
  const typed = query.trim();
  const matches = searchAreas(areas, typed);
  const isMatch = ({ id }: Area) => matches.some((match) => match.id === id);
  const inPlan = { title: 'Already in this plan', data: areasInPlan.filter((area) => !isMatch(area)) };
  const sections = typed
    ? [{ title: 'Matching areas', data: matches }, inPlan]
    : [inPlan, { title: 'All areas', data: areas }];

  const top = (
    <>
      {heading}
      <View style={styles.field}>
        <TextField
          label="Search areas"
          isLabelHidden
          prefix={<Icon name="magnify" />}
          clearLabel="Clear search"
          placeholder="Area, town or island"
          value={query}
          onChangeText={setQuery}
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
      <SectionList
        sections={sections.filter(({ data }) => data.length > 0)}
        keyExtractor={({ id }) => id}
        stickySectionHeadersEnabled={false}
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingBottom: insets.bottom }}
        ListHeaderComponent={
          <>
            {/* Large text would leave no room for the list, so everything scrolls. */}
            {isStacked ? top : null}
            {typed && !matches.length ? (
              <Text style={styles.noMatch}>{`No area called “${typed}”. Try the town name.`}</Text>
            ) : null}
          </>
        }
        renderSectionHeader={({ section }) => (
          <Text variant="label" color="inkMuted" accessibilityRole="header" style={styles.sectionTitle}>
            {section.title}
          </Text>
        )}
        renderItem={({ item }) => (
          <AreaRow area={item} isChosen={item.id === chosenId} onPress={() => onChoose(item)} />
        )}
      />
    </>
  );
}

function AreaRow({ area, isChosen, onPress }: { area: Area; isChosen: boolean; onPress: () => void }) {
  const location = areaLocation(area);
  return (
    <PressScale
      accessibilityRole="button"
      accessibilityLabel={`${area.name}, ${location}`}
      accessibilityState={{ selected: isChosen }}
      onPress={onPress}
      style={[styles.row, isChosen && styles.rowChosen]}
      pressedStyle={styles.rowChosen}
    >
      <View style={styles.fill}>
        <Text variant="name">{area.name}</Text>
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
  noMatch: { paddingHorizontal: space.edge, paddingTop: space.lg },
  sectionTitle: { paddingHorizontal: space.edge, paddingTop: space.lg, paddingBottom: space.xs },
  // The chosen row's colour starts 10 outside the words, which stay in line with the rest.
  row: {
    minHeight: size.personRow,
    marginHorizontal: space.edge - ROW_PADDING,
    paddingHorizontal: ROW_PADDING,
    paddingVertical: space.sm,
    borderRadius: radius.field,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  rowChosen: { backgroundColor: color.paper },
});
