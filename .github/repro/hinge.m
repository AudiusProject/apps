#import <Foundation/Foundation.h>
#import <dlfcn.h>
#import <mach/mach_time.h>
int main(int argc, char **argv) {
  @autoreleasepool {
    double degrees = argc > 1 ? atof(argv[1]) : 180;
    void *io = dlopen("/System/Library/Frameworks/IOKit.framework/IOKit", RTLD_NOW);
    if (!io) { printf("no IOKit %s\n", dlerror()); return 1; }
    CFDataRef (*serialize)(CFTypeRef, CFOptionFlags) = dlsym(io, "IOCFSerialize");
    CFTypeRef (*vendor)(CFAllocatorRef, uint64_t, uint32_t, uint32_t, uint32_t, const uint8_t *, CFIndex, uint32_t) = dlsym(io, "IOHIDEventCreateVendorDefinedEvent");
    CFTypeRef (*simple)(CFAllocatorRef) = dlsym(io, "IOHIDEventSystemClientCreateSimpleClient");
    CFTypeRef (*full)(CFAllocatorRef) = dlsym(io, "IOHIDEventSystemClientCreate");
    void (*dispatch)(CFTypeRef, CFTypeRef) = dlsym(io, "IOHIDEventSystemClientDispatchEvent");
    void (*sender)(CFTypeRef, uint64_t) = dlsym(io, "IOHIDEventSetSenderID");
    printf("symbols %d %d %d %d %d %d\n", !!serialize, !!vendor, !!simple, !!full, !!dispatch, !!sender);
    NSDictionary *d = @{@"provider": @"com.apple.Virtualization.VirtualMachines", @"source": @"hinge-slider-control", @"type": @"range", @"value": @(degrees)};
    NSData *data = CFBridgingRelease(serialize((__bridge CFTypeRef)d, 1));
    printf("payload %lu bytes\n", (unsigned long)data.length);
    CFTypeRef clients[2] = { full ? full(NULL) : NULL, simple ? simple(NULL) : NULL };
    for (int i = 0; i < 2; i++) {
      if (!clients[i]) { printf("client %d missing\n", i); continue; }
      CFTypeRef e = vendor(NULL, mach_absolute_time(), 0xFF61, 0x5B, 0, data.bytes, data.length, 0);
      if (sender) sender(e, 0x8000000817319372ULL);
      dispatch(clients[i], e);
      printf("sent %.0f with client %d\n", degrees, i);
      [[NSRunLoop currentRunLoop] runUntilDate:[NSDate dateWithTimeIntervalSinceNow:1]];
    }
  }
  return 0;
}
