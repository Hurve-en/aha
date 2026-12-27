import type { ComponentRef, Ref } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';

import { Icon, Text } from '../../components';
import type { Traveller } from '../../plan';
import { color, radius, size, space, type } from '../../theme';
import { isOrganizer, nameInSentence } from './names';

export type NameField = ComponentRef<typeof TextInput>;

export type PersonRowProps = {
  traveller: Traveller;
  nameRef: Ref<NameField>;
  onRename: (name: string) => void;
  onChooseArea: () => void;
  onRemove: () => void;
};

/** One traveller. Swiping a friend's row left shows "Remove", which VoiceOver reaches without a swipe. */
export function PersonRow({ traveller, nameRef, onRename, onChooseArea, onRemove }: PersonRowProps) {
  const { width } = useWindowDimensions();
  const { name, area } = traveller;
  const who = nameInSentence(traveller);
  const isBlank = !name.trim();

  const person = (
    <View style={[styles.row, { width }]}>
      <View style={styles.initial} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Text variant="evidenceTitle" color="person" maxFontSizeMultiplier={1.2}>
          {isBlank ? '?' : [...name.trim()][0]?.toUpperCase()}
        </Text>
      </View>
      {isOrganizer(traveller) ? (
        <Text variant="name" style={styles.name}>
          {name}
        </Text>
      ) : (
        <TextInput
          ref={nameRef}
          accessibilityLabel="Friend's name"
          value={name}
          onChangeText={onRename}
          onBlur={() => onRename(name.trim())}
          autoFocus={isBlank}
          placeholder="Friend's name"
          placeholderTextColor={color.person}
          maxLength={MAX_NAME_LENGTH}
          autoCapitalize="words"
          autoCorrect={false}
          autoComplete="off"
          returnKeyType="done"
          style={[styles.name, styles.nameInput]}
        />
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={area ? `Area for ${who}: ${area.name}` : `Choose an area for ${who}`}
        onPress={onChooseArea}
        style={({ pressed }) => [styles.area, !area && styles.areaMissing, pressed && styles.areaPressed]}
      >
        <Text
          variant="support"
          weight={area ? 'medium' : 'bold'}
          color={area ? 'ink' : 'person'}
          style={styles.areaName}
        >
          {area ? area.name : 'Choose area'}
        </Text>
        <Icon name="chevron-down" color={area ? 'ink' : 'person'} small />
      </Pressable>
    </View>
  );

  if (isOrganizer(traveller)) return person;

  return (
    <ScrollView
      horizontal
      bounces={false}
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      decelerationRate="fast"
      snapToOffsets={[0, REMOVE_WIDTH]}
      style={styles.swipe}
    >
      {person}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Remove ${who}`}
        onPress={onRemove}
        style={({ pressed }) => [styles.remove, pressed && styles.removePressed]}
      >
        <Text variant="support" weight="bold" color="onGreen">
          Remove
        </Text>
      </Pressable>
    </ScrollView>
  );
}

const MAX_NAME_LENGTH = 40;
const REMOVE_WIDTH = 96;
const INITIAL_SIZE = 32;
const AREA_WIDTH = 176;

const styles = StyleSheet.create({
  // A scroll view grows by default, which would stretch the rows down the screen.
  swipe: { flexGrow: 0, flexShrink: 0 },
  row: {
    minHeight: size.listRow,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.xs,
    borderBottomWidth: 1,
    borderBottomColor: color.line,
  },
  initial: {
    width: INITIAL_SIZE,
    height: INITIAL_SIZE,
    borderRadius: radius.full,
    backgroundColor: color.personTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { flex: 1 },
  // No line height: iOS moves the text in a one-line field off centre when it has one.
  nameInput: { minHeight: size.minTouch, fontFamily: type.name.fontFamily, fontSize: type.name.fontSize, color: color.ink },
  area: {
    width: AREA_WIDTH,
    minHeight: size.minTouch,
    paddingHorizontal: space.md,
    borderRadius: radius.small,
    borderWidth: 1.5,
    borderColor: color.surfaceMuted,
    backgroundColor: color.surfaceMuted,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
  },
  areaMissing: { borderColor: color.person, backgroundColor: color.surface },
  areaPressed: { backgroundColor: color.greenTint },
  areaName: { flex: 1 },
  remove: { width: REMOVE_WIDTH, alignItems: 'center', justifyContent: 'center', backgroundColor: color.ink },
  removePressed: { backgroundColor: color.inkMuted },
});
