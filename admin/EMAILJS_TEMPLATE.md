# EmailJS template for notifications

`api/notify.ts` sends every email through one EmailJS template. Create it once and the same template serves orders, dealer approvals and service updates.

## Steps

1. In EmailJS, add an email service (Gmail or any provider) and copy its Service ID into `EMAILJS_SERVICE_ID`.
2. Create a template and copy its Template ID into `EMAILJS_TEMPLATE_ID`.
3. In Account, General, copy the Public Key into `EMAILJS_PUBLIC_KEY`.
4. In Account, Security, enable "Allow EmailJS API for non-browser applications" and copy the Private Key into `EMAILJS_PRIVATE_KEY`. Server calls fail with 403 until this is on.

## Template variables

The function sends these `template_params`:

| Variable | Content | Where to use it |
| --- | --- | --- |
| `{{to_email}}` | Recipient email address | The **To email** field of the template settings |
| `{{subject}}` | Short title, for example `Order #AB12CD status: shipped` | The **Subject** field |
| `{{to_name}}` | Recipient name | Greeting in the body |
| `{{message}}` | Full message text | Body |

The To field must contain exactly `{{to_email}}`. Without it EmailJS has no recipient and rejects the request.

## Suggested template

Subject:

```
{{subject}}
```

To email:

```
{{to_email}}
```

Body:

```
Hello {{to_name}},

{{message}}

Califnco
```

The message text already greets the customer by name, so you can drop the "Hello {{to_name}}" line if you prefer. Keep `{{to_name}}` in the template or in the From name if you want the variable to be used somewhere.
