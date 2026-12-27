import { Header } from '../../components';
import { usePlan } from '../../plan';
import { useWaysBack } from './useWaysBack';
import { choiceWords, count } from './words';

export function ResultsHeader({ title, hasFilters = false }: { title: string; hasFilters?: boolean }) {
  const { travellers, stops, pricePesos, groupProblem } = usePlan();
  const { toChoose, toGroup } = useWaysBack();
  const people = count(travellers.length, 'person', 'people');
  return (
    <Header
      title={title}
      subtitle={stops.length > 0 ? `${choiceWords(stops, pricePesos)} · ${people}` : undefined}
      onBack={groupProblem ? toGroup : toChoose}
      action={hasFilters ? { icon: 'tune-variant', label: 'Change filters', onPress: toChoose } : undefined}
    />
  );
}
