import DateTimePicker from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Icon, Link, PressScale, Sheet, Text, type SheetProps } from '../../components';
import { color, radius, size, space } from '../../theme';
import { dayWords, inManila, lastDay, MANILA, manilaDay, manilaTime, nextHour, pickedOf, startProblem, timeWords, type Picked } from './startTime';

type StartTimeSheetProps = Pick<SheetProps, 'busy' | 'error'> & {
  /** Null the first time. */
  startsAt: string | null;
  now: number;
  /** Without a time when it stays the same. */
  onSend: (startsAt?: string) => void;
  onNewLink: () => void;
  onClose: () => void;
};

/** Asks when the outing starts, in Philippine time whatever the phone is set to. */
export function StartTimeSheet({ startsAt, now, onSend, onNewLink, onClose, busy, error }: StartTimeSheetProps) {
  const before = pickedOf(startsAt);
  const [picked, setPicked] = useState(before);
  const [open, setOpen] = useState<keyof Picked | null>(null);
  const { day, time } = picked;
  const problem = startProblem(picked, now);
  const isDifferent = day !== before.day || time !== before.time;

  // The calendar and the wheel always show something as chosen, so that is what opening them chooses.
  const openDay = () => {
    setPicked({ ...picked, day: day ?? manilaDay(now) });
    setOpen('day');
  };
  const openTime = () => {
    setPicked({ ...picked, time: time ?? nextHour(now) });
    setOpen('time');
  };

  return (
    <Sheet
      question="When does it start?"
      body={open || error ? undefined : 'Friends can answer until then, or until you make an outing final.'}
      busy={busy}
      error={open ? null : error}
      keepLabel={open ? 'Done' : startsAt ? `Keep ${dayWords(new Date(startsAt))}` : 'Not now'}
      onKeep={open ? () => setOpen(null) : onClose}
    >
      <PickRow label="Date" value={day && dayWords(inManila(day, '12:00'))} placeholder="Choose date" isOpen={open === 'day'} onPress={openDay} />
      {open === 'day' && day ? (
        <DateTimePicker
          testID="picker"
          mode="date"
          display="inline"
          value={inManila(day, '12:00')}
          minimumDate={inManila(manilaDay(now), '00:00')}
          maximumDate={inManila(lastDay(now), '23:59')}
          onValueChange={(_event, at) => setPicked({ ...picked, day: manilaDay(at.getTime()) })}
          {...LOOK}
        />
      ) : null}
      <PickRow
        label="Time"
        value={time && timeWords(inManila(manilaDay(now), time))}
        placeholder="Choose time"
        isOpen={open === 'time'}
        isWrong={Boolean(day && time && problem)}
        onPress={openTime}
      />
      {open === 'time' && time ? (
        <DateTimePicker
          testID="picker"
          mode="time"
          display="spinner"
          value={inManila(manilaDay(now), time)}
          onValueChange={(_event, at) => setPicked({ ...picked, time: manilaTime(at.getTime()) })}
          {...LOOK}
        />
      ) : null}
      {open ? null : (
        <>
          {startsAt || error ? null : (
            <View style={styles.privacy}>
              <Icon name="lock-outline" color="inkMuted" small />
              <Text variant="support" color="inkMuted" style={styles.fill}>
                They see names, places and this time. Never areas or travel times.
              </Text>
            </View>
          )}
          <Button
            label={startsAt && isDifferent ? 'Save and send link' : 'Send link'}
            icon="export-variant"
            loading={busy}
            disabledReason={problem}
            onPress={() => onSend(isDifferent && day && time ? inManila(day, time).toISOString() : undefined)}
          />
          {startsAt && !isDifferent && !busy ? (
            <View style={styles.centred}>
              <Link label="Make a new link" onPress={onNewLink} />
            </View>
          ) : null}
        </>
      )}
    </Sheet>
  );
}

/** The app is always light, also when the phone is dark. */
const LOOK = { timeZoneName: MANILA, themeVariant: 'light', accentColor: color.ink } as const;

type PickRowProps = { label: string; value: string | null; placeholder: string; isOpen: boolean; isWrong?: boolean; onPress: () => void };

function PickRow({ label, value, placeholder, isOpen, isWrong = false, onPress }: PickRowProps) {
  return (
    <View style={styles.row}>
      <Text variant="name">{label}</Text>
      <PressScale
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${value ?? 'not chosen'}`}
        accessibilityState={{ expanded: isOpen }}
        onPress={onPress}
        style={[styles.pill, !value && styles.empty, isWrong && styles.wrong]}
      >
        <Text variant="support" weight="bold" style={styles.shrink}>
          {value ?? placeholder}
        </Text>
        <Icon name="chevron-down" small />
      </PressScale>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
  centred: { alignItems: 'center' },
  privacy: { flexDirection: 'row', gap: space.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: space.md, rowGap: space.xs },
  pill: {
    minHeight: size.minTouch,
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.lg,
    borderRadius: radius.full,
    borderWidth: 2,
    borderColor: color.paper,
    backgroundColor: color.paper,
  },
  empty: { borderColor: color.ink, backgroundColor: color.ground },
  wrong: { borderColor: color.danger, backgroundColor: color.ground },
});
