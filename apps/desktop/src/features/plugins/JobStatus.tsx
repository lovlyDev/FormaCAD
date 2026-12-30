import {t} from "../../i18n";

export function JobStatus({title,step,cancel}: {title:string;step:number;cancel:()=>void}) {
  return <aside className="plugin-job">
    <span role="status">{t("{{value0}} · step {{value1}}", {value0:title, value1:step})}</span>
    <button type="button" onClick={cancel}>{t("Cancel")}</button>
  </aside>;
}
