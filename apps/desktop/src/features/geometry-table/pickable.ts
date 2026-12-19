import { createContext } from "react";
export const Pickable = createContext<ReadonlySet<string> | null>(null);
