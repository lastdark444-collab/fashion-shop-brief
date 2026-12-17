/** Общая ошибка формы (не относится к конкретному полю), например «Неверный email или пароль». */
export function FormError({ message }: { message: string | null }) {
  return (
    <div aria-live="assertive" className="empty:hidden">
      {message && (
        <p role="alert" className="border-l-2 border-destructive pl-3 text-sm text-destructive">
          {message}
        </p>
      )}
    </div>
  );
}
