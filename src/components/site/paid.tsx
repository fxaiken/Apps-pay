"use client";

import { useEffect } from "react";
import { clearBag } from "./state";

/** Esvazia o carrinho quando a encomenda está paga, ou registada para pagar pelo Instagram. */
export function Paid() {
  useEffect(() => {
    if (sessionStorage.getItem("nr.paying") === "bag") clearBag();
    sessionStorage.removeItem("nr.paying");
  }, []);
  return null;
}
