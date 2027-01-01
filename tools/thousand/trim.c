// A program of Node that has loaded the engine keeps 400 MB that nobody uses: small pieces that were freed while it began, and that the C library gives back to the system only when it is told to. This tells it.
#include <malloc.h>
#include <pthread.h>
#include <unistd.h>

static void *loop(void *nothing) {
  for (int times = 0;; times++) {
    sleep(times < 4 ? 15 : 60);
    malloc_trim(0);
  }
  return nothing;
}
__attribute__((constructor)) static void begin(void) {
  pthread_t thread;
  pthread_create(&thread, 0, loop, 0);
}
