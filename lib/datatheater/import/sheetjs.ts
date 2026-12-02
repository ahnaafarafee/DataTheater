/**
 * The only module that imports SheetJS. It is loaded with a dynamic import() when a
 * workbook is opened, so CSV users never download it.
 */
export { read, utils, SSF } from "xlsx";
