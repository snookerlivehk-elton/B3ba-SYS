import { redirect } from "next/navigation";

/** Legacy path: template editing lives under Settings → 文件／范本. */
export default function DocTemplatesRedirectPage() {
  redirect("/settings/document-templates");
}
