"""Turtle drawing commands rendered into the cell using the Agg backend."""
from math import cos, sin, radians, ceil
import matplotlib.pyplot as plt

_axes = None

def _canvas():
    global _axes
    if _axes is None or not plt.fignum_exists(_axes.figure.number) or plt.figure(_axes.figure.number) is not _axes.figure:
        _, _axes = plt.subplots(figsize=(5, 4))
        _axes.set_aspect('equal', adjustable='datalim')
        _axes.axis('off')
    return _axes

class Turtle:
    def __init__(self, shape='classic', **kwargs):
        self.x = self.y = self.angle = 0
        self._down = True
        self.ink = self.fill = 'black'
        self.width_value = 1
        self.path = None

    def position(self): return self.x, self.y
    pos = position
    def xcor(self): return self.x
    def ycor(self): return self.y
    def heading(self): return self.angle % 360
    def setheading(self, angle): self.angle = angle
    seth = setheading
    def left(self, angle): self.angle += angle
    lt = left
    def right(self, angle): self.angle -= angle
    rt = right
    def penup(self): self._down = False
    up = pu = penup
    def pendown(self): self._down = True
    down = pd = pendown
    def isdown(self): return self._down

    def goto(self, x, y=None):
        if y is None: x, y = x
        if self._down:
            _canvas().plot([self.x, x], [self.y, y], color=self.ink,
                           linewidth=self.width_value, solid_capstyle='round')
        self.x, self.y = x, y
        if self.path is not None: self.path.append(self.pos())

    setpos = setposition = goto
    def setx(self, x): self.goto(x, self.y)
    def sety(self, y): self.goto(self.x, y)
    def home(self): self.goto(0, 0); self.setheading(0)
    def forward(self, distance):
        a = radians(self.angle)
        self.goto(self.x + distance*cos(a), self.y + distance*sin(a))
    fd = forward
    def backward(self, distance): self.forward(-distance)
    bk = back = backward
    def circle(self, radius, extent=360, steps=None):
        n = steps or max(1, ceil(abs(extent)/6))
        delta = extent / n * (1 if radius >= 0 else -1)
        self.left(delta/2)
        for _ in range(n):
            self.forward(2*radius*sin(radians(delta/2)))
            self.left(delta)
        self.right(delta/2)
    def pensize(self, size=None):
        if size is None: return self.width_value
        self.width_value = size
    width = pensize
    def color(self, *args):
        if not args: return self.ink, self.fill
        if len(args)==3: args=(args,)
        self.ink, self.fill = args[0], args[-1]
    def pencolor(self, *args):
        if not args: return self.ink
        self.ink = args[0] if len(args)==1 else args
    def fillcolor(self, *args):
        if not args: return self.fill
        self.fill = args[0] if len(args)==1 else args
    def begin_fill(self): self.path=[self.pos()]
    def end_fill(self):
        if self.path: _canvas().fill(*zip(*self.path),color=self.fill,zorder=0)
        self.path=None
    def dot(self, size=6, color=None):
        _canvas().scatter([self.x],[self.y],s=size**2,c=[color or self.ink])
    def write(self, text, move=False, align='left', font=('Arial',10,'normal')):
        _canvas().text(self.x, self.y, str(text),ha=align,fontsize=font[1],color=self.ink)
    def clear(self): _canvas().clear(); _canvas().axis('off')
    def reset(self): self.clear(); self.__init__()
    def speed(self,*args): return 0
    def hideturtle(self,*args): pass
    ht = st = showturtle = shape = hideturtle

Pen = Turtle
_pen = Turtle()
for _name in dir(Turtle):
    if not _name.startswith('_'): globals()[_name]=getattr(_pen,_name)
down = pendown

class Screen:
    def bgcolor(self,color): _canvas().figure.set_facecolor(color)
    def title(self,text): _canvas().set_title(text)
    def done(self,*args,**kwargs): pass
    mainloop = exitonclick = bye = tracer = update = setup = done

_screen = Screen()
for _name in dir(Screen):
    if not _name.startswith('_'): globals()[_name]=getattr(_screen,_name)
