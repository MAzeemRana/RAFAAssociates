import Explorer from '../components/Explorer';
import { getSettings } from '../lib/data/settings';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const {hero_heading,hero_copy,hero_eyebrow}=await getSettings();
  return <Explorer home settings={{hero_heading,hero_copy,hero_eyebrow}} />;
}
