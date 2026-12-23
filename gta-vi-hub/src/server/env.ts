import "server-only";
/** Na Railway, o domínio e o volume chegam em variáveis próprias; as nossas têm prioridade. */
const domain = process.env.RAILWAY_PUBLIC_DOMAIN;
export const APP_ORIGIN = process.env.APP_ORIGIN || (domain ? `https://${domain}` : "");
export const DATA_PATH = process.env.DATA_DIR || process.env.RAILWAY_VOLUME_MOUNT_PATH || "./data";
