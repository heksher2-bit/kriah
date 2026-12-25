/* תמונה 224x224 -> וקטור תכונות (DINOv3). הכול רץ במחשב של המשתמש. */
importScripts('ort.wasm.min.js');
ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = new URL('./', self.location.href).href;
var ses = null, M = [0.485, 0.456, 0.406], D = [0.229, 0.224, 0.225], N = 224, P = N * N;
self.onmessage = async function (e) {
  var m = e.data;
  try {
    if (m.model) { ses = await ort.InferenceSession.create(m.model, { executionProviders: ['wasm'], externalData: [{ path: 'model_q4.onnx_data', data: m.data }] }); postMessage({ ready: true }); return; }
    var n = m.px.length, x = new Float32Array(n * 3 * P), i, c, k;
    for (i = 0; i < n; i++) for (c = 0; c < 3; c++) for (k = 0; k < P; k++) x[(i * 3 + c) * P + k] = (m.px[i][k * 4 + c] / 255 - M[c]) / D[c];
    var f = {}; f[ses.inputNames[0]] = new ort.Tensor('float32', x, [n, 3, N, N]);
    var r = await ses.run(f), t = r.pooler_output, W = t.dims[1], out = [];
    for (i = 0; i < n; i++) {
      var v = t.data.slice(i * W, i * W + W), s = 0;
      for (k = 0; k < W; k++) s += v[k] * v[k];
      s = Math.sqrt(s) || 1; for (k = 0; k < W; k++) v[k] /= s;
      out.push(v);
    }
    postMessage({ id: m.id, out: out });
  } catch (err) { postMessage({ id: m.id, err: String(err && err.message || err) }); }
};
