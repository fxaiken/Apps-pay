"use client";

import { useEffect } from "react";
import { clearBag } from "./state";

/** Esvazia o carrinho só depois de o PaySuite confirmar o pagamento. */
export function Paid() {
  useEffect(() => {
    if (sessionStorage.getItem("nr.paying") === "bag") clearBag();
    sessionStorage.removeItem("nr.paying");
  }, []);
  return null;
}
