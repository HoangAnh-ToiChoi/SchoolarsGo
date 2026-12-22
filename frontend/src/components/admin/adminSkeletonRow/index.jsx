import { Skeleton } from '~/components/ui/skeleton';

export default function AdminSkeletonRow({ cells }) {
  return (
    <tr role="status">
      {Array.from({ length: cells }).map((_, i) => (
        <td key={i} className="px-4 py-4">
          <Skeleton className="h-4 w-3/4" />
        </td>
      ))}
    </tr>
  );
}
