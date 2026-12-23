/**
 * The two emails an admin edits before sending: `public/acceptance-template.html`
 * and `public/custom-email-template.html`. The dialog shows the template's body in
 * an editable iframe (`editorDocument`) and sends what it became (`emailDocument`).
 *
 * Pictures live in `public/email` here and in Backend's `assets/email`. The editor
 * loads ours; a sent email names them `cid:<name>` and Backend attaches its own copy,
 * so they show even where remote images are blocked.
 */

export interface TemplateParts {
  /** The template's `<style>` tags, kept separate: Gmail drops a whole tag it can't parse. */
  styles: string;
  body: string;
}

export function splitTemplate(html: string): TemplateParts {
  const styles = html.match(/<style[^>]*>[\s\S]*?<\/style>/gi) ?? [];
  const body = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  return { styles: styles.join("\n"), body: body ? body[1] : html };
}

function htmlDocument({ styles, body }: TemplateParts, bodyAttributes = ""): string {
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light dark">
  <meta name="supported-color-schemes" content="light dark">
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Tajawal:wght@500;700;800&amp;display=swap">
  ${styles}
</head>
<body class="bg" style="margin:0;padding:0" dir="rtl"${bodyAttributes}>
${body}
</body>
</html>`;
}

export function editorDocument(parts: TemplateParts): string {
  return htmlDocument(parts, ' contenteditable="true"');
}

/** The email to send. Without a WhatsApp link, the button that needs it goes too. */
export function emailDocument(parts: TemplateParts, whatsappUrl?: string): string {
  const doc = new DOMParser().parseFromString(htmlDocument(parts), "text/html");
  doc.querySelectorAll("script").forEach((el) => el.remove());
  for (const name of ["onclick", "onerror", "onload", "onmouseover"]) {
    doc.querySelectorAll(`[${name}]`).forEach((el) => el.removeAttribute(name));
  }
  const link = whatsappUrl?.trim();
  if (link) {
    doc.querySelectorAll("a[href]").forEach((el) => {
      if (/\{\{whatsappUrl\}\}/i.test(el.getAttribute("href")!)) el.setAttribute("href", link);
    });
  } else {
    doc.querySelectorAll("[data-whatsapp]").forEach((el) => el.remove());
  }
  return attachPictures(`<!DOCTYPE html>\n${doc.documentElement.outerHTML}`);
}

export function attachPictures(html: string): string {
  return html.replace(/src="\/email\/([a-z-]+)\.png"/g, 'src="cid:$1"');
}

/** The reverse of `attachPictures`, to show a sent email's pictures in Admin. */
export function showPictures(html: string): string {
  return html.replace(/src="cid:([a-z-]+)"/g, 'src="/email/$1.png"');
}
