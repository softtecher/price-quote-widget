# Price quote widget

An instant price calculator you can add to any website with one script. Customers pick what they need, see the price straight away, and send you the request.

**[Try the live demo](https://softtecher.github.io/price-quote-widget/)**

![The calculator showing a home cleaning quote](preview.png)

- Works on any site: plain HTML, WordPress, Shopify, React
- No dependencies and no build step
- Your prices live in a small settings file, so there is no code to change
- Works with a keyboard and a screen reader
- Styles are kept separate, so your theme cannot break it

## Quick start

Copy the `src` folder to your website, then add:

```html
<script type="module" src="/src/widget.js"></script>

<price-quote>
  <script type="application/json">
  {
    "title": "Home cleaning",
    "currency": "USD",
    "base": 40,
    "minimum": 75,
    "fields": [
      { "id": "rooms", "type": "number", "label": "Bedrooms", "min": 1, "max": 6, "price": 20, "included": 1 },
      { "id": "depth", "type": "choice", "label": "Type of clean", "options": [
        { "id": "regular", "label": "Regular" },
        { "id": "deep", "label": "Deep clean", "multiply": 1.5 }
      ] },
      { "id": "oven", "type": "toggle", "label": "Inside the oven", "price": 15 }
    ]
  }
  </script>
</price-quote>
```

You can also keep the settings in their own file: `<price-quote src="/prices.json"></price-quote>`.

## Receive the request

```js
document.querySelector('price-quote').addEventListener('quote-request', (event) => {
  fetch('/api/quotes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(event.detail),
  });
});
```

Prices in the browser can be edited by the visitor. Work out the final price again on your server with the same function:

```js
import { calculateQuote } from './src/quote.js';
const { total } = calculateQuote(config, answers);
```

## Settings

| Setting | What it does |
|---|---|
| `title`, `button`, `note`, `totalLabel` | Text on the calculator |
| `currency`, `locale` | How money is shown. Default: `USD`, `en-US` |
| `base`, `baseLabel` | Starting price and its name |
| `minimum` | The lowest price you accept |
| `taxRate`, `taxLabel` | For example `0.15` for 15% |
| `fields` | The questions, in order |

| Field type | Options |
|---|---|
| `number` | `min`, `max`, `step`, `value`, `price` per unit, `included` free units |
| `choice` | `options`, each with a `label` and a `price` or `multiply` |
| `toggle` | `price` or `multiply` |

The price is worked out in this order: base and fields, then multipliers, then the minimum, then tax.

Add `theme="dark"` for a dark version, or set your own colour:

```css
price-quote { --accent: #0a7d55; }
```

## Tests

```bash
npm test
```

## Need it set up for you?

[SoftTecher](https://softtecher.com) builds websites, online stores, apps and automation. Write to info@softtecher.com.

## License

[MIT](LICENSE)
