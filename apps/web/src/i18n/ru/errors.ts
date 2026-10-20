// Messages that come back from the API in English (shown through translateServerError)
const ru: Record<string, string> = {
  'Something went wrong. Please try again.': 'Что-то пошло не так. Попробуйте ещё раз.',
  'Validation error': 'Проверьте введённые данные',
  'Invalid email': 'Неверный email',
  'Invalid email or password': 'Неверный email или пароль',
  'Email already registered': 'Этот email уже зарегистрирован',
  'Please agree to the terms of service and privacy policy': 'Примите условия использования и политику конфиденциальности',
  'User not found': 'Пользователь не найден',
  'Open Botsmith from Telegram to sign in': 'Чтобы войти, откройте Botsmith из Telegram',
  'Telegram sign-in expired. Close and reopen the app.': 'Вход через Telegram устарел. Закройте и снова откройте приложение.',
  'Too many attempts. Please wait {minutes} minutes and try again.':
    'Слишком много попыток. Подождите {minutes} минуту и попробуйте снова.|Слишком много попыток. Подождите {minutes} минуты и попробуйте снова.|Слишком много попыток. Подождите {minutes} минут и попробуйте снова.',
  // Flow schema messages (packages/flow/src/schema.ts)
  'Two start blocks use {trigger}': 'Два блока «Команда» используют {trigger}',
  'Quiz "{id}" needs a right answer': 'В квизе «{id}» нужно отметить правильный ответ',
  'Block "{id}" points to missing block "{target}"': 'Блок «{id}» ведёт к несуществующему блоку «{target}»',
  'Duplicate node id "{id}"': 'Повторяющийся id блока «{id}»',
  'Must be at least {count} characters': 'Нужно не меньше {count} символа|Нужно не меньше {count} символов|Нужно не меньше {count} символов',
  'Must be at most {count} characters': 'Нужно не больше {count} символа|Нужно не больше {count} символов|Нужно не больше {count} символов',
  'Use a two-letter language code like en': 'Укажите двухбуквенный код языка, например en',
  'Tags can use letters, numbers, - and _': 'В метках можно использовать буквы, цифры, - и _',
  'Use an https:// address': 'Укажите адрес https://',
  'Enter the channel as @username': 'Укажите канал как @имя',
  'Invalid url': 'Неверная ссылка',
  Required: 'Обязательное поле',
};

export default ru;
