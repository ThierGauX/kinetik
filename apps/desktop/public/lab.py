"""Small adapters for the offline Kinetik laboratory."""
import ast
import contextlib
import io
import json
import sys
import traceback


def symbolic(source, action, point):
    import sympy as sp
    x = sp.Symbol("x")
    functions = {name: getattr(sp, name) for name in
                 ("cos", "sin", "tan", "exp", "log", "sqrt", "Abs")}
    functions["abs"] = sp.Abs
    names = {"x": x, "pi": sp.pi, "e": sp.E}
    operations = {ast.Add: lambda a, b: a + b, ast.Sub: lambda a, b: a - b,
                  ast.Mult: lambda a, b: a * b, ast.Div: lambda a, b: a / b,
                  ast.Pow: lambda a, b: a ** b}

    def parse(node):
        if isinstance(node, ast.Name) and node.id in names:
            return names[node.id]
        if isinstance(node, ast.Constant) and type(node.value) in (int, float):
            return sp.Rational(str(node.value))
        if isinstance(node, ast.UnaryOp) and isinstance(node.op, (ast.USub, ast.UAdd)):
            return (-1 if isinstance(node.op, ast.USub) else 1) * parse(node.operand)
        if isinstance(node, ast.BinOp) and type(node.op) in operations:
            return operations[type(node.op)](parse(node.left), parse(node.right))
        if (isinstance(node, ast.Call) and isinstance(node.func, ast.Name)
                and node.func.id in functions and len(node.args) == 1 and not node.keywords):
            return functions[node.func.id](parse(node.args[0]))
        raise ValueError("Expression attendue en x, par exemple sin(x) + 2*x^2")

    expr = parse(ast.parse(source.strip().replace("^", "**"), mode="eval").body)
    actions = {
        "Dérivée": lambda: sp.diff(expr, x),
        "Primitive": lambda: sp.integrate(expr, x),
        "Racines": lambda: sp.solve(expr, x),
        "Factoriser": lambda: sp.factor(expr),
        "Limite à droite": lambda: sp.limit(expr, x, sp.Rational(point)),
    }
    value = actions[action]()
    return {"text": str(value), "latex": sp.latex(value)}


def query(sql):
    import sqlite3
    with contextlib.closing(sqlite3.connect(":memory:")) as db:
        cursor = db.execute(sql)
        columns = [c[0] for c in cursor.description or ()]
        rows = cursor.fetchmany(101)
        return {"text": "\n".join("  |  ".join(map(str, row)) for row in [columns, *rows[:100]])
                + ("\n… 100 lignes affichées" if len(rows) > 100 else "")}


def trace_cell(source, namespace):
    import reprlib
    frames = []
    output = io.StringIO()
    error = ""

    def trace(frame, event, arg):
        if frame.f_code.co_filename != "<cellule>":
            return None
        if len(frames) >= 500:
            sys.settrace(None)
            return None
        if event in ("line", "return", "exception"):
            values = {}
            for key, value in frame.f_locals.items():
                if key.startswith("_") or callable(value) or isinstance(value, type(sys)):
                    continue
                values[key] = reprlib.repr(value)[:150]
                if len(values) == 30:
                    break
            frames.append({"line": frame.f_lineno, "event": event, "variables": values})
        return trace

    previous = sys.gettrace()
    try:
        compiled = compile(source, "<cellule>", "exec")
        with contextlib.redirect_stdout(output):
            sys.settrace(trace)
            exec(compiled, namespace)
    except BaseException as exc:
        error = "".join(traceback.format_exception_only(exc))
    finally:
        sys.settrace(previous)
    return {"frames": frames, "text": (output.getvalue() + error)[:12000]}


def laboratory(request, namespace):
    data = json.loads(request)
    source = data["code"]
    if data["mode"] == "sql":
        result = query(source)
    elif data["mode"] == "debug":
        result = trace_cell(source, namespace)
    else:
        result = symbolic(source, data["action"], data["point"])
    return json.dumps(result)
