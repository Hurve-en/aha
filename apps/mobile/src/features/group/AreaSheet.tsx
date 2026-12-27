import type { Area } from '@aha/api';
import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, SectionList, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { failureText, type ApiFailure, type RequestState } from '../../api';
import { Button, Icon, IconButton, Message, Text } from '../../components';
import type { Traveller } from '../../plan';
import { color, radius, size, space, type } from '../../theme';
import { areaLocation, searchAreas } from './areaSearch';
import { isOrganizer, nameInSentence } from './names';

export type AreaSheetProps = {
  traveller: Traveller;
  areas: RequestState<Area[]>;
  /** Areas the other people in the plan start from. */
  areasInPlan: Area[];
  onChoose: (area: Area) => void;
  onRemove: () => void;
  onClose: () => void;
};

export function AreaSheet({ traveller, areas, areasInPlan, onChoose, onRemove, onClose }: AreaSheetProps) {
  const who = nameInSentence(traveller);
  return (
    <Modal animationType="slide" presentationStyle="pageSheet" allowSwipeDismissal onRequestClose={onClose}>
      <View style={styles.sheet}>
        <View style={styles.top}>
          <Text variant="title" accessibilityRole="header" style={styles.title}>
            {isOrganizer(traveller) ? 'Where are you coming from?' : `Where is ${who} coming from?`}
          </Text>
          <IconButton icon="close" label="Close" onPress={onClose} />
        </View>
        {isOrganizer(traveller) ? null : (
          <Pressable accessibilityRole="button" onPress={onRemove} style={styles.remove}>
            <Text variant="support" weight="bold" color="green" style={styles.link}>
              Remove {who} from the plan
            </Text>
          </Pressable>
        )}
        {areas.status === 'loading' ? <LoadingAreas /> : null}
        {areas.status === 'failed' ? <FailedAreas error={areas.error} onRetry={areas.retry} /> : null}
        {areas.status === 'done' ? (
          <AreaSearch areas={areas.data} areasInPlan={areasInPlan} chosenId={traveller.area?.id} onChoose={onChoose} />
        ) : null}
      </View>
    </Modal>
  );
}

function LoadingAreas() {
  return (
    <View style={styles.loading}>
      <ActivityIndicator color={color.green} />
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

type AreaSearchProps = Pick<AreaSheetProps, 'areasInPlan' | 'onChoose'> & { areas: Area[]; chosenId?: string };

function AreaSearch({ areas, areasInPlan, chosenId, onChoose }: AreaSearchProps) {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const typed = query.trim();
  const matches = searchAreas(areas, typed);
  const isMatch = ({ id }: Area) => matches.some((match) => match.id === id);
  const inPlan = { title: 'Already in this plan', data: areasInPlan.filter((area) => !isMatch(area)) };
  const sections = typed
    ? [{ title: 'Matching areas', data: matches }, inPlan]
    : [inPlan, { title: 'All areas', data: areas }];

  return (
    <>
      <View style={styles.field}>
        <Icon name="magnify" />
        <TextInput
          accessibilityLabel="Search areas"
          placeholder="Area, town or island"
          placeholderTextColor={color.inkMuted}
          value={query}
          onChangeText={setQuery}
          autoFocus
          autoCorrect={false}
          autoComplete="off"
          clearButtonMode="while-editing"
          returnKeyType="search"
          maxLength={MAX_QUERY_LENGTH}
          style={styles.input}
        />
      </View>
      <SectionList
        sections={sections.filter(({ data }) => data.length > 0)}
        keyExtractor={({ id }) => id}
        stickySectionHeadersEnabled={false}
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingBottom: insets.bottom }}
        ListHeaderComponent={
          typed && !matches.length ? (
            <Text style={styles.noMatch}>{`No area called “${typed}”. Try the town name.`}</Text>
          ) : undefined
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
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${area.name}, ${location}`}
      accessibilityState={{ selected: isChosen }}
      onPress={onPress}
      style={({ pressed }) => [styles.row, (isChosen || pressed) && styles.rowTinted]}
    >
      <View style={styles.rowText}>
        <Text variant="name">{area.name}</Text>
        <Text variant="support" color="inkMuted">
          {location}
        </Text>
      </View>
      {isChosen ? <Icon name="check" color="green" /> : null}
    </Pressable>
  );
}

const MAX_QUERY_LENGTH = 60;

const styles = StyleSheet.create({
  sheet: { flex: 1, paddingTop: space.sm, backgroundColor: color.surface },
  top: { flexDirection: 'row', alignItems: 'center', paddingLeft: space.lg },
  title: { flex: 1 },
  remove: { minHeight: size.minTouch, justifyContent: 'center', alignSelf: 'flex-start', paddingHorizontal: space.lg },
  link: { textDecorationLine: 'underline' },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md },
  failed: { flexGrow: 1 },
  retry: { paddingHorizontal: space.lg },
  field: {
    minHeight: size.button,
    marginTop: space.xs,
    marginHorizontal: space.lg,
    paddingHorizontal: space.md,
    borderRadius: radius.control,
    borderWidth: 2,
    borderColor: color.green,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  // No line height: iOS moves the text in a one-line field off centre when it has one.
  input: { flex: 1, minHeight: size.touch, fontFamily: type.body.fontFamily, fontSize: type.body.fontSize, color: color.ink },
  noMatch: { paddingHorizontal: space.lg, paddingTop: space.lg },
  sectionTitle: { paddingHorizontal: space.lg, paddingTop: space.lg, paddingBottom: space.sm },
  row: {
    minHeight: size.listRow,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderBottomWidth: 1,
    borderBottomColor: color.line,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  rowTinted: { backgroundColor: color.greenTint },
  rowText: { flex: 1 },
});
