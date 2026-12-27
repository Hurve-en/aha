import type { Area } from '@aha/api';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';

import { listAreas, useRequest } from '../api';
import { Button, Header, Icon, Screen, Text } from '../components';
import { AreaSheet } from '../features/group/AreaSheet';
import { groupProblemText } from '../features/group/names';
import { PersonRow, type NameField } from '../features/group/PersonRow';
import { MAX_PEOPLE, usePlan, type Traveller } from '../plan';
import { size, space } from '../theme';

export default function GroupScreen() {
  const router = useRouter();
  const { travellers, isFull, groupProblem, addFriend, rename, setArea, removeFriend } = usePlan();
  const areas = useRequest(listAreas);
  const [choosingForId, setChoosingForId] = useState<string | null>(null);
  const nameFields = useRef(new Map<string, NameField>());

  const choosingFor = travellers.find(({ id }) => id === choosingForId);
  const closeSheet = () => setChoosingForId(null);

  const addOrFinishFriend = () => {
    const unnamed = travellers.find(({ name }) => !name.trim());
    if (unnamed) nameFields.current.get(unnamed.id)?.focus();
    else addFriend('');
  };

  return (
    <Screen
      header={<Header title="Who's coming?" onBack={() => router.dismissTo('/')} />}
      footer={
        <Button
          label="Choose what to do"
          disabledReason={groupProblemText(groupProblem, travellers)}
          reasonColor="person"
          onPress={() => {
            Keyboard.dismiss();
            router.navigate('/choose');
          }}
        />
      }
    >
      <View style={styles.privacy}>
        <Icon name="lock-outline" color="inkMuted" small />
        <Text variant="support" color="inkMuted" style={styles.grow}>
          Pick an area, not an address. Friends never see where others start.
        </Text>
      </View>
      {travellers.map((traveller) => (
        <PersonRow
          key={traveller.id}
          traveller={traveller}
          nameRef={(field) => {
            if (field) nameFields.current.set(traveller.id, field);
            else nameFields.current.delete(traveller.id);
          }}
          onRename={(name) => rename(traveller.id, name)}
          onChooseArea={() => setChoosingForId(traveller.id)}
          onRemove={() => removeFriend(traveller.id)}
        />
      ))}
      <View style={styles.addRow}>
        {isFull ? (
          <Text variant="support" color="inkMuted" style={styles.grow}>
            A plan can have {MAX_PEOPLE} people
          </Text>
        ) : (
          <Pressable accessibilityRole="button" accessibilityLabel="Add a friend" onPress={addOrFinishFriend} style={styles.add}>
            {({ pressed }) => (
              <>
                <Icon name="plus" color={pressed ? 'greenPressed' : 'green'} />
                <Text variant="name" color={pressed ? 'greenPressed' : 'green'}>
                  Add a friend
                </Text>
              </>
            )}
          </Pressable>
        )}
        <Text variant="support" color="inkMuted">
          {travellers.length} of {MAX_PEOPLE}
        </Text>
      </View>
      {choosingFor ? (
        <AreaSheet
          traveller={choosingFor}
          areas={areas}
          areasInPlan={areasOfOthers(travellers, choosingFor)}
          onChoose={(area) => {
            setArea(choosingFor.id, area);
            closeSheet();
          }}
          onRemove={() => {
            removeFriend(choosingFor.id);
            closeSheet();
          }}
          onClose={closeSheet}
        />
      ) : null}
    </Screen>
  );
}

/** Each area once, however many people start there. */
function areasOfOthers(travellers: Traveller[], person: Traveller): Area[] {
  const areas = travellers.flatMap(({ id, area }) => (area && id !== person.id ? [area] : []));
  return areas.filter((area, index) => areas.findIndex(({ id }) => id === area.id) === index);
}

const styles = StyleSheet.create({
  privacy: { flexDirection: 'row', gap: space.sm, paddingHorizontal: space.lg, paddingTop: space.xs, paddingBottom: space.md },
  grow: { flex: 1 },
  addRow: { minHeight: size.listRow, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg },
  add: { flex: 1, minHeight: size.touch, flexDirection: 'row', alignItems: 'center', gap: space.md },
});
