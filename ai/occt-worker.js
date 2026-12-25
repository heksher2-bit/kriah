/* STEP / IGES -> משולשים, באמצעות OpenCascade */
importScripts('occt-import-js.js');
var lib = occtimportjs({ locateFile: function (p) { return new URL(p, self.location.href).href; } });
self.onmessage = async function (e) {
  var m = e.data;
  try {
    var o = await lib, P = { linearUnit: 'millimeter', linearDeflectionType: 'bounding_box_ratio', linearDeflection: 0.002, angularDeflection: 0.5 };
    var r = m.kind === 'iges' ? o.ReadIgesFile(new Uint8Array(m.buf), P) : o.ReadStepFile(new Uint8Array(m.buf), P);
    if (!r || !r.success) throw new Error('read');
    var n = 0; r.meshes.forEach(function (h) { n += h.index.array.length; });
    if (!n) throw new Error('empty');
    var t = new Float32Array(n * 3), k = 0;
    r.meshes.forEach(function (h) { var a = h.attributes.position.array, ix = h.index.array; for (var i = 0; i < ix.length; i++) { var j = ix[i] * 3; t[k++] = a[j]; t[k++] = a[j + 1]; t[k++] = a[j + 2]; } });
    postMessage({ id: m.id, tris: t }, [t.buffer]);
  } catch (err) { postMessage({ id: m.id, err: String(err && err.message || err) }); }
};
