/**
 * Versão do estik mostrada nas telas. Vem do "version" do package.json
 * (o Vite injeta no build). Para mudar, troque só lá.
 */
export const APP_VERSION = __APP_VERSION__;

/** Rótulo curto: "v2" para 2.x.y. */
export const APP_VERSION_LABEL = `v${APP_VERSION.split(".")[0]}`;
