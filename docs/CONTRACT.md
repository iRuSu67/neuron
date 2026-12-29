# Model and display contract

The drawing uses twelve units on each axis. Pixel intensity at its center is the distance falloff clamp(1.15 − distance to the nearest stroke segment, 0, 1). Input is row-major. Empty ink clears the view and bypasses inference.

The model contains 5,338 little-endian float32 parameters. For each dense layer, output-major weights precede biases. Training exports transposed scikit-learn matrices. The Wasm buffer holds 202 contiguous float32 values.

| Span, end excluded | Contents |
| --- | --- |
| 0–144 | Input pixels |
| 144–176 | ReLU A |
| 176–192 | ReLU B |
| 192–202 | Softmax over logits after subtracting their maximum |

Call buffer() for the byte offset. Write 144 values then call predict(maskA, maskB). A set bit suppresses the corresponding unit after ReLU. IDs 0 through 31 map to mask A. IDs 32 through 47 map to mask B from its low bit. Copy outputs before calling again. One instance runs synchronously.

The inspector uses one-based unit numbers within each layer. Its values are raw activations. Brightness divides by the larger of 1 and the maximum in that layer. Edges are sampled for clarity. Traveling dots illustrate the forward direction. The graph does not claim causal attribution or depict elapsed computation time.
