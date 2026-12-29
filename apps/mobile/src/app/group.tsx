import type { Area } from '@aha/api';
import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';

import { listAreas, useRequest } from '../api';
import { Button, Header, Icon, PressScale, Screen, Strip, Text, usePhoneLayout, useReduceMotion } from '../components';
import { AreaSheet } from '../features/group/AreaSheet';
import { GroupLineUp } from '../features/group/GroupLineUp';
import { groupProblemText } from '../features/group/names';
import { PersonRow, type NameField } from '../features/group/PersonRow';
import { useGoBack } from '../features/login/useGoBack';
import { MAX_PEOPLE, usePlan, type Traveller } from '../plan';
import { color, HELPER_MAX_SCALE, radius, size, space } from '../theme';

export default function GroupScreen() {
  const router = useRouter();
  const goBack = useGoBack();
  const { travellers, copyOf, isFull, groupProblem, addFriend, rename, setArea, removeFriend } = usePlan();
  const areas = useRequest(listAreas);
  const { isStacked } = usePhoneLayout();
  const isReduced = useReduceMotion();
  const [idsAtOpening] = useState(() => travellers.map(({ id }) => id));
  const isNew = ({ id }: Traveller) => !idsAtOpening.includes(id);
  const [choosingForId, setChoosingForId] = useState<string | null>(null);
  const nameFields = useRef(new Map<string, NameField>());

  const choosingForIndex = travellers.findIndex(({ id }) => id === choosingForId);
  const choosingFor = travellers[choosingForIndex];
  const closeSheet = () => setChoosingForId(null);

  const addOrFinishFriend = () => {
    const unnamed = travellers.find(({ name }) => !name.trim());
    if (unnamed) nameFields.current.get(unnamed.id)?.focus();
    else addFriend('');
  };

  return (
    <Screen
      background="lilac"
      header={<Header backBackground="ground" onBack={goBack} />}
      footer={
        <Button
          label="Choose what to do"
          disabledReason={groupProblemText(groupProblem, travellers)}
          onPress={() => {
            Keyboard.dismiss();
            router.navigate('/choose');
          }}
        />
      }
    >
      <Text variant="display" accessibilityRole="header" style={styles.title}>
        Who&apos;s coming?
      </Text>
      {isStacked ? null : (
        <GroupLineUp
          travellers={travellers}
          isNew={isNew}
          isReduced={isReduced}
          onAdd={isFull ? undefined : addOrFinishFriend}
        />
      )}
      <View style={styles.sheet}>
        {copyOf ? (
          <View style={styles.copy}>
            <Strip text="Changing a copy, not the saved plan." />
          </View>
        ) : null}
        <View style={styles.privacy}>
          <Icon name="lock-outline" color="inkMuted" small />
          <Text variant="support" color="inkMuted" maxFontSizeMultiplier={HELPER_MAX_SCALE} style={styles.fill}>
            Pick an area, not an address. Friends never see it.
          </Text>
        </View>
        {travellers.map((traveller, index) => (
          <PersonRow
            key={traveller.id}
            traveller={traveller}
            index={index}
            isNew={isNew(traveller)}
            isReduced={isReduced}
            nameRef={(field) => {
              if (field) nameFields.current.set(traveller.id, field);
              else nameFields.current.delete(traveller.id);
            }}
            onRename={(name) => rename(traveller.id, name)}
            onChooseArea={() => {
              // A name field that still has the keyboard would get it back when the area sheet closes.
              Keyboard.dismiss();
              setChoosingForId(traveller.id);
            }}
            onRemove={() => removeFriend(traveller.id)}
          />
        ))}
        <View style={[styles.addRow, isStacked && styles.addRowStacked]}>
          {isFull ? (
            <Text variant="support" color="inkMuted">
              A plan can have {MAX_PEOPLE} people
            </Text>
          ) : (
            <>
              <PressScale accessibilityRole="button" accessibilityLabel="Add a friend" onPress={addOrFinishFriend} style={[styles.add, !isStacked && styles.fill]}>
                <View style={styles.plus}>
                  <Icon name="plus" />
                </View>
                <Text variant="name" style={styles.fill}>
                  Add a friend
                </Text>
              </PressScale>
              <Text variant="support" color="inkMuted">
                {travellers.length} of {MAX_PEOPLE}
              </Text>
            </>
          )}
        </View>
        <View style={styles.belowSheet} />
      </View>
      {choosingFor ? (
        <AreaSheet
          traveller={choosingFor}
          index={choosingForIndex}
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
  title: { paddingHorizontal: space.edge, paddingTop: space.sm, paddingBottom: space.lg },
  sheet: {
    flexGrow: 1,
    paddingTop: 14,
    paddingBottom: space.md,
    borderTopLeftRadius: radius.sheetBig,
    borderTopRightRadius: radius.sheetBig,
    backgroundColor: color.ground,
  },
  // Keeps the sheet white when the list is pulled past its end.
  belowSheet: { position: 'absolute', top: '100%', left: 0, right: 0, height: 600, backgroundColor: color.ground },
  copy: { paddingHorizontal: space.lg, paddingBottom: space.md },
  privacy: { flexDirection: 'row', gap: space.sm, paddingHorizontal: space.edge, paddingBottom: 6 },
  fill: { flex: 1 },
  addRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.edge },
  addRowStacked: { flexDirection: 'column', alignItems: 'stretch', gap: space.xs },
  add: { minHeight: size.iconButton, flexDirection: 'row', alignItems: 'center', gap: space.md },
  plus: { width: size.faceRow, alignItems: 'center' },
});
