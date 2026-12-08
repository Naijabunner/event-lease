import { Suspense } from "react";
import { SearchView } from "./search-view";

/* -------------------------------------------------------------------------- */
/*                                  / (search)                                 */
/* -------------------------------------------------------------------------- */

export default function SearchPage() {
  return (
    <Suspense>
      <SearchView />
    </Suspense>
  );
}
