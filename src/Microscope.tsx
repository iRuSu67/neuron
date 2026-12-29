import type { Signal } from "./model";
export function Microscope({
  weight,
  signal,
  id,
}: {
  weight: (i: number) => number;
  signal: Signal;
  id: number;
}) {
  const first = id < 32,
    index = first ? id : id - 32;
  const prev = signal.layers[first ? 0 : 1],
    offset = first ? 0 : 4640;
  const bias = weight(offset + prev.length * (first ? 32 : 16) + index);
  const inputs = prev.map((v, i) => {
    const w = weight(offset + index * prev.length + i);
    return { v, w, i, product: v * w };
  });
  const sum = inputs.reduce((s, c) => s + c.product, bias);
  const disabled = signal.disabled.includes(id);
  return (
    <details className="micro">
      <summary>
        Advanced · Inspect incoming weights{" "}
        <small>· {prev.length} inputs</small>
      </summary>
      {signal.blank ? (
        <p>Draw a digit to inspect its inputs.</p>
      ) : (
        <>
          <p>
            A weight determines how much each input adds or subtracts. Multiply
            each input by its weight. Add the products and the bias (
            {bias.toFixed(3)}) and the sum is {sum.toFixed(3)}.{" "}
            {disabled
              ? "This unit is disabled, so its output is zero."
              : "Negative totals become zero. This rule is called ReLU."}
          </p>
          <div
            className="tableScroll"
            tabIndex={0}
            role="region"
            aria-label="Inputs sorted by absolute contribution"
          >
            <table>
              <thead>
                <tr>
                  <th>{first ? "Pixel (x, y)" : "Unit"}</th>
                  <th>Input</th>
                  <th>Weight</th>
                  <th>Product</th>
                </tr>
              </thead>
              <tbody>
                {inputs
                  .sort((a, b) => Math.abs(b.product) - Math.abs(a.product))
                  .map(({ v, w, i, product }) => (
                    <tr key={i}>
                      <td>
                        {first
                          ? (i % 12) + 1 + ", " + (Math.floor(i / 12) + 1)
                          : i + 1}
                      </td>
                      <td>{v.toFixed(3)}</td>
                      <td>{w.toFixed(3)}</td>
                      <td
                        style={{
                          color:
                            product < 0 ? "var(--negative)" : "var(--cyan)",
                        }}
                      >
                        {product.toFixed(3)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </details>
  );
}
