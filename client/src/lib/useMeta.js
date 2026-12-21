import { useEffect, useState } from "react";
import { api } from "./api";

let cache = null;

export function useMeta() {
  const [meta, setMeta] = useState(cache);
  const [error, setError] = useState("");

  useEffect(() => {
    if (cache) return;
    let alive = true;
    api("/meta", { auth: false })
      .then((d) => {
        cache = d;
        if (alive) setMeta(d);
      })
      .catch((e) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, []);

  return { meta, error };
}
