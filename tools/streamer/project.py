"""Shows the first pictures of a film again and again on a screen of Xvfb, 60 a second and each at its time, over all other windows: in place of what a graphics card would draw (film.ts).

    python3 project.py FILM DISPLAY WIDTH HEIGHT COUNT

All of them lie in memory that the X server has too, so a picture costs it one copy and this program nothing. ffplay needs two processors for the same and loses a third of them.
"""
import ctypes, ctypes.util, subprocess, sys, time

film, display, width, height, count = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), int(sys.argv[5])
c, x, ext = (ctypes.CDLL(ctypes.util.find_library(name), use_errno=True) for name in ('c', 'X11', 'Xext'))
pointer, number, long = ctypes.c_void_p, ctypes.c_int, ctypes.c_ulong


class Segment(ctypes.Structure):
    _fields_ = [('seg', long), ('id', number), ('address', pointer), ('only_read', number)]


class Attributes(ctypes.Structure):
    _fields_ = [('background_pixmap', long), ('background', long), ('border_pixmap', long), ('border', long), ('bit_gravity', number), ('win_gravity', number), ('backing_store', number), ('planes', long), ('pixel', long), ('save_under', number),
                ('event_mask', ctypes.c_long), ('dont_propagate', ctypes.c_long), ('override_redirect', number), ('colormap', long), ('cursor', long)]


c.shmat.restype = x.XOpenDisplay.restype = x.XDefaultVisual.restype = x.XCreateGC.restype = ext.XShmCreateImage.restype = pointer
x.XDefaultRootWindow.restype = x.XCreateWindow.restype = long
c.shmget.argtypes, c.shmat.argtypes = (number, ctypes.c_size_t, number), (number, pointer, number)
size = width * height * 4
held = Segment(id=c.shmget(0, size * count, 0o1600))
held.address = c.shmat(held.id, None, 0)
if held.id < 0 or held.address == pointer(-1).value:
    sys.exit('no memory for the film')
pictures = memoryview((ctypes.c_char * (size * count)).from_address(held.address)).cast('B')
source = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', film, '-frames:v', str(count), '-f', 'rawvideo', '-pix_fmt', 'bgr0', '-'], stdout=subprocess.PIPE)
have = 0
while have < len(pictures) and (read := source.stdout.readinto(pictures[have:have + (1 << 20)])):
    have += read
source.wait()
count = have // size

it = pointer(x.XOpenDisplay(display.encode()))
window = long(x.XCreateWindow(it, long(x.XDefaultRootWindow(it)), 0, 0, width, height, 0, 24, 1, pointer(x.XDefaultVisual(it, 0)), long(1 << 9), ctypes.byref(Attributes(override_redirect=1))))
image = pointer(ext.XShmCreateImage(it, pointer(x.XDefaultVisual(it, 0)), 24, 2, None, ctypes.byref(held), width, height))
ext.XShmAttach(it, ctypes.byref(held))
x.XMapRaised(it, window)
x.XSync(it, 0)
c.shmctl(held.id, 0, None)  # It is gone as soon as both have ended.
pen, data = pointer(x.XCreateGC(it, window, long(0), None)), ctypes.cast(image.value + 16, ctypes.POINTER(pointer))  # XImage: three numbers, a fourth, and then where the picture lies
print('shows', count, flush=True)
began, turn = time.perf_counter(), 0
while True:
    data[0] = held.address + size * (turn % count)
    ext.XShmPutImage(it, window, pen, image, 0, 0, 0, 0, width, height, 0)
    if turn % 30 == 0:
        x.XRaiseWindow(it, window)
    x.XSync(it, 0)
    now = time.perf_counter() - began
    turn = max(turn + 1, int(now * 60))
    time.sleep(max(0, turn / 60 - now))
