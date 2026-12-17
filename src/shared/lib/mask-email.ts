/** «anna@mail.ru» → «a***@mail.ru»: показываем, куда ушёл код, не раскрывая адрес целиком. */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");
  if (at <= 0) return email;
  return `${email[0]}***${email.slice(at)}`;
}
