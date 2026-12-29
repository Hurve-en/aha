import type { ComponentRef, Ref } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Face, Icon, PressScale, Text, usePhoneLayout } from '../../components';
import type { Traveller } from '../../plan';
import { color, maxScale, size, space, type } from '../../theme';
import { isOrganizer, nameInSentence } from './names';
import { NewFace } from './NewFace';

export type NameField = ComponentRef<typeof TextInput>;

export type PersonRowProps = {
  traveller: Traveller;
  /** The person's place in the plan, which picks their face. */
  index: number;
  isNew: boolean;
  isReduced: boolean;
  nameRef: Ref<NameField>;
  onRename: (name: string) => void;
  onChooseArea: () => void;
  onRemove: () => void;
};

/** One traveller. Swiping a friend's row left shows "Remove", which VoiceOver reaches without a swipe. */
export function PersonRow({ traveller, index, isNew, isReduced, nameRef, onRename, onChooseArea, onRemove }: PersonRowProps) {
  const { width, isStacked } = usePhoneLayout();
  const { name, area } = traveller;
  const who = nameInSentence(traveller);
  const face = { index, size: size.faceRow };

  const person = (
    <View style={[styles.row, isStacked && styles.rowStacked, { width }]}>
      <View style={[styles.person, !isStacked && styles.fill]}>
        {isNew ? <NewFace isReduced={isReduced} {...face} /> : <Face {...face} />}
        {isOrganizer(traveller) ? (
          <Text variant="name" style={styles.fill}>
            {name}
          </Text>
        ) : (
          <TextInput
            ref={nameRef}
            accessibilityLabel="Friend's name"
            value={name}
            onChangeText={(text) => onRename(onOneLine(text))}
            // The field's own text, because `name` is still an older one when the phone is busy.
            onEndEditing={({ nativeEvent }) => onRename(onOneLine(nativeEvent.text).trim())}
            autoFocus={!name.trim()}
            placeholder="Friend's name"
            placeholderTextColor={color.inkMuted}
            maxLength={MAX_NAME_LENGTH}
            maxFontSizeMultiplier={maxScale.name}
            multiline={isStacked}
            submitBehavior="blurAndSubmit"
            autoCapitalize="words"
            autoCorrect={false}
            autoComplete="off"
            returnKeyType="done"
            style={[styles.fill, styles.nameInput]}
          />
        )}
      </View>
      <PressScale
        accessibilityRole="button"
        accessibilityLabel={area ? `Area for ${who}: ${area.name}` : `Choose an area for ${who}`}
        onPress={onChooseArea}
        style={[styles.area, !isStacked && styles.areaBeside, !area && styles.areaMissing]}
      >
        <Text variant="support" weight={area ? 'medium' : 'bold'} style={isStacked ? styles.fill : styles.areaName}>
          {area ? area.name : 'Choose area'}
        </Text>
        <Icon name="chevron-down" small />
      </PressScale>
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
        <Text variant="support" weight="bold" color="onInk">
          Remove
        </Text>
      </Pressable>
    </ScrollView>
  );
}

/** A pasted line break would otherwise stay in the name, now that large text can wrap. */
const onOneLine = (text: string) => text.replace(/\n/g, ' ');

const MAX_NAME_LENGTH = 40;
const REMOVE_WIDTH = 96;
const MAX_AREA_WIDTH = 176;

const styles = StyleSheet.create({
  // A scroll view grows by default, which would stretch the rows down the screen.
  swipe: { flexGrow: 0, flexShrink: 0 },
  row: {
    minHeight: size.personRow,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.edge,
    paddingVertical: 6,
  },
  rowStacked: { flexDirection: 'column', alignItems: 'stretch', gap: space.sm, paddingVertical: space.md },
  person: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  fill: { flex: 1 },
  // No line height: iOS moves the text in a one-line field off centre when it has one.
  nameInput: { minHeight: size.minTouch, fontFamily: type.name.fontFamily, fontSize: type.name.fontSize, color: color.ink },
  area: {
    minHeight: size.minTouch,
    paddingLeft: space.lg,
    paddingRight: space.md,
    paddingVertical: space.xs,
    borderRadius: size.minTouch / 2,
    borderWidth: 2,
    borderColor: color.paper,
    backgroundColor: color.paper,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  areaBeside: { maxWidth: MAX_AREA_WIDTH },
  areaMissing: { borderColor: color.ink, backgroundColor: color.ground },
  areaName: { flexShrink: 1 },
  remove: { width: REMOVE_WIDTH, alignItems: 'center', justifyContent: 'center', backgroundColor: color.ink },
  removePressed: { backgroundColor: color.inkMuted },
});
