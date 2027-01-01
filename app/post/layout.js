import { notFound } from 'next/navigation';
import { publicHiringEnabled } from '../../lib/features';

export default function PostingLayout({ children }) {
  if (!publicHiringEnabled) notFound();
  return children;
}
