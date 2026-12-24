---
# Spanish translation of src/content/projects/wallet-co.md. DRAFT by Claude: review the wording.
summary: "Una app de finanzas que modela tus productos bancarios reales: los saldos coinciden sin conectarse al banco."
role: Proyecto personal, desde la especificación del producto hasta el despliegue.
---

## Qué es

La mayoría de las apps de presupuesto tratan cada cuenta como un simple número. wallet_co modela lo que hace cada producto: un bolsillo de ahorro gana intereses cada noche, una compra a 12 cuotas acumula intereses antes del corte de la tarjeta, y una cuenta colombiana paga el 4×1000 en sus salidas.

De vez en cuando escribes el saldo real de tu banco. La app muestra la diferencia, y las cuentas detrás de cada movimiento automático.

Es una app web pensada sobre todo para la pantalla de inicio del iPhone, con cuentas en varias monedas, presupuestos y un número de "disponible para gastar hoy".

<figure>
<div class="shots">
<img src="/projects/wallet-co/home.png" width="500" height="1083" loading="lazy" alt="Inicio: patrimonio neto, disponible para gastar hoy y presupuesto del mes" />
<img src="/projects/wallet-co/quick-add.png" width="500" height="1083" loading="lazy" alt="Registro rápido: un gasto con la tarjeta Visa, con teclado numérico y categorías" />
<img src="/projects/wallet-co/card.png" width="500" height="1083" loading="lazy" alt="Tarjeta de crédito: último corte, intereses hasta hoy y una compra a 12 cuotas" />
<img src="/projects/wallet-co/budget.png" width="500" height="1083" loading="lazy" alt="Presupuesto: disponible para gastar, dinero por asignar y un pago de tarjeta marcado como cubierto" />
</div>
<figcaption>Inicio, registro rápido, tarjeta de crédito y presupuesto, con datos inventados.</figcaption>
</figure>

## Cómo funciona

- **Los saldos nunca se guardan.** Siempre se calculan a partir del registro de transacciones, y los montos son enteros en la unidad más pequeña de cada moneda, así que no hay sorpresas de redondeo.
- **Los procesos nocturnos** cargan las tasas de cambio y registran los intereses. Pueden correr dos veces sin duplicar nada, y recuperan los días perdidos.
- **Cada usuario ve solo sus datos.** PostgreSQL lo garantiza con seguridad a nivel de fila, y la app nunca pide credenciales bancarias.
- **Pruebas y despliegue automáticos.** Más de 700 pruebas unitarias, además de pruebas de base de datos y de extremo a extremo. Las migraciones llegan a producción al hacer merge.

Las razones de cada decisión están escritas como [registros de decisiones de arquitectura](https://github.com/Juanmipaez/wallet_co/tree/main/docs/adr) (en inglés).

## Estado

El registro de transacciones, los motores de intereses y tarjetas, y el presupuesto están listos. Ahora trabajo en los últimos detalles: idiomas, bancos preconfigurados, una página de privacidad y la eliminación de cuentas.

## Cómo ejecutarlo

Necesitas Node.js 24, pnpm, Docker y la CLI de Supabase.

```sh
git clone https://github.com/Juanmipaez/wallet_co
cd wallet_co
pnpm install
supabase start              # muestra la URL y las claves locales
cp .env.example .env.local  # pégalas aquí
pnpm dev                    # http://localhost:3000
```
