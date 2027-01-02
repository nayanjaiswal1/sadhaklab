"use client";

import { createContext, useContext } from "react";

const InitialUnreadContext = createContext(0);

export const InitialUnreadProvider = InitialUnreadContext.Provider;

export const useInitialUnread = (): number => useContext(InitialUnreadContext);
