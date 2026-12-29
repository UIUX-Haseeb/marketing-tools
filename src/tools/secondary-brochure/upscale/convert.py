#!/usr/bin/env python3
"""Turns Real-ESRGAN's realesr-general-x4v3.pth (BSD-3-Clause, github.com/xinntao/Real-ESRGAN, release
v0.2.5.0) into the ONNX file the browser runs. Needs numpy only; run once.

    python3 convert.py realesr-general-x4v3.pth ../../../../public/tools/secondary-brochure/upscale/realesr-general-x4v3.onnx

The network (SRVGGNetCompact): 34 convolutions with PReLU between them, then 48 channels rearranged into
a picture 4x as wide and high, added to the input enlarged 4x. Input and output: RGB, 0..1, 1x3xHxW.
"""
import collections, pickle, struct, sys, zipfile
import numpy as np

def load(path):
    """The weights, without running anything from the file: any class outside this list is refused."""
    z = zipfile.ZipFile(path)
    root = [n for n in z.namelist() if n.endswith("data.pkl")][0][:-8]
    def tensor(st, off, size, stride, *_):
        return st[off:off + int(np.prod(size))].reshape(size)
    ok = {("collections", "OrderedDict"): collections.OrderedDict, ("torch._utils", "_rebuild_tensor_v2"): tensor, ("torch", "FloatStorage"): np.float32}
    class U(pickle.Unpickler):
        def find_class(self, m, n):
            if (m, n) not in ok: raise pickle.UnpicklingError(f"refused {m}.{n}")
            return ok[m, n]
        def persistent_load(self, p): return np.frombuffer(z.read(root + "data/" + p[2]), p[1])
    return U(z.open(root + "data.pkl")).load()["params"]

# Just enough protobuf for an ONNX file.
def varint(n):
    out = b""
    while n > 127: out += bytes([n & 127 | 128]); n >>= 7
    return out + bytes([n])
def field(no, v):
    if isinstance(v, int): return varint(no << 3) + varint(v)
    v = v.encode() if isinstance(v, str) else v
    return varint(no << 3 | 2) + varint(len(v)) + v
def attr(name, v):
    if isinstance(v, int): return field(1, name) + field(3, v) + field(20, 2)
    if isinstance(v, str): return field(1, name) + field(4, v) + field(20, 3)
    return field(1, name) + b"".join(field(8, i) for i in v) + field(20, 7)
def node(op, ins, out, **at):
    return field(1, b"".join(field(1, i) for i in ins) + field(2, out) + field(3, out) + field(4, op) + b"".join(field(5, attr(k, v)) for k, v in at.items()))
def const(name, a):
    return field(5, b"".join(field(1, d) for d in a.shape) + field(2, 1) + field(8, name) + field(9, a.astype("<f4").tobytes()))
def info(no, name, h, w):
    dims = b"".join(field(1, field(1, d) if isinstance(d, int) else field(2, d)) for d in (1, 3, h, w))
    return field(no, field(1, name) + field(2, field(1, field(1, 1) + field(2, dims))))

def main(src, dst):
    p = load(src)
    nodes, consts, x = b"", b"", "image"
    last = max(int(k.split(".")[1]) for k in p)
    for i in range(last + 1):
        w = p[f"body.{i}.weight"]
        if w.ndim == 4:
            consts += const(f"w{i}", w) + const(f"b{i}", p[f"body.{i}.bias"])
            nodes += node("Conv", [x, f"w{i}", f"b{i}"], f"x{i}", kernel_shape=[3, 3], pads=[1, 1, 1, 1], strides=[1, 1])
        else:
            consts += const(f"w{i}", w.reshape(-1, 1, 1))
            # PReLU written out as max(x, 0) - w * max(-x, 0): the browser's GPU runtime has no PReLU.
            nodes += node("Relu", [x], f"p{i}") + node("Neg", [x], f"m{i}") + node("Relu", [f"m{i}"], f"n{i}")
            nodes += node("Mul", [f"n{i}", f"w{i}"], f"s{i}") + node("Sub", [f"p{i}", f"s{i}"], f"x{i}")
        x = f"x{i}"
    consts += const("scales", np.array([1, 1, 4, 4], np.float32))
    nodes += node("DepthToSpace", [x], "detail", blocksize=4, mode="CRD")
    nodes += node("Resize", ["image", "", "scales"], "base", mode="nearest", coordinate_transformation_mode="asymmetric", nearest_mode="floor")
    nodes += node("Add", ["base", "detail"], "large")
    graph = nodes + field(2, "realesr-general-x4v3") + consts + info(11, "image", "h", "w") + info(12, "large", "h4", "w4")
    open(dst, "wb").write(field(1, 8) + field(2, "prov-toys") + field(7, graph) + field(8, field(1, "") + field(2, 16)))

main(*sys.argv[1:3])
