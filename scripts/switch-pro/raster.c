// Stream length-prefixed SVG frames into ffmpeg as native little-endian BGRA.
#include <librsvg/rsvg.h>
#include <stdio.h>
#include <stdint.h>
int main(void) {
  const RsvgRectangle viewport = {0, 0, 1920, 1080};
  cairo_surface_t *surface = cairo_image_surface_create(CAIRO_FORMAT_ARGB32, 1920, 1080);
  cairo_t *context = cairo_create(surface);
  uint32_t size;
  while(fread(&size, sizeof(size), 1, stdin)==1) {
    if(size > 10000000) return 1;
    unsigned char *svg = g_malloc(size);
    if(fread(svg, 1, size, stdin)!=size) return 1;
    GError *error=NULL;
    RsvgHandle *handle=rsvg_handle_new_from_data(svg,size,&error);
    g_free(svg);
    if(!handle || !rsvg_handle_render_document(handle,context,&viewport,&error)) {
      fprintf(stderr,"%s\n",error ? error->message : "Could not render SVG");
      return 1;
    }
    g_object_unref(handle);
    cairo_surface_flush(surface);
    if(fwrite(cairo_image_surface_get_data(surface),1920*1080*4,1,stdout)!=1)return 1;
  }
  cairo_destroy(context);
  cairo_surface_destroy(surface);
  return ferror(stdin)!=0;
}
