#import "CloudKeychain.h"
#import <Security/Security.h>

@implementation CloudKeychain

RCT_EXPORT_MODULE();

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

- (NSMutableDictionary *)queryForKey:(NSString *)key
{
  NSString *bundleId = [[NSBundle mainBundle] bundleIdentifier] ?: @"co.audius.audiusmusic";
  return [@{
    (__bridge id)kSecClass: (__bridge id)kSecClassGenericPassword,
    (__bridge id)kSecAttrService: [bundleId stringByAppendingString:@".cloud-keychain"],
    (__bridge id)kSecAttrAccount: key,
    (__bridge id)kSecAttrSynchronizable: (__bridge id)kCFBooleanTrue
  } mutableCopy];
}

- (NSString *)messageForStatus:(OSStatus)status
{
  NSString *message = (__bridge_transfer NSString *)SecCopyErrorMessageString(status, NULL);
  return message ?: [NSString stringWithFormat:@"Keychain error %d", (int)status];
}

RCT_EXPORT_METHOD(getItem:(NSString *)key
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)
{
  NSMutableDictionary *query = [self queryForKey:key];
  query[(__bridge id)kSecReturnData] = (__bridge id)kCFBooleanTrue;
  query[(__bridge id)kSecMatchLimit] = (__bridge id)kSecMatchLimitOne;

  CFTypeRef result = NULL;
  OSStatus status = SecItemCopyMatching((__bridge CFDictionaryRef)query, &result);
  if (status == errSecItemNotFound) {
    resolve([NSNull null]);
    return;
  }
  if (status != errSecSuccess) {
    reject(@"cloud_keychain_get_failed", [self messageForStatus:status], nil);
    return;
  }
  NSData *data = (__bridge_transfer NSData *)result;
  NSString *value = [[NSString alloc] initWithData:data encoding:NSUTF8StringEncoding];
  resolve(value ?: [NSNull null]);
}

RCT_EXPORT_METHOD(setItem:(NSString *)key
                  value:(NSString *)value
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)
{
  NSData *data = [value dataUsingEncoding:NSUTF8StringEncoding];
  NSMutableDictionary *attributes = [self queryForKey:key];
  attributes[(__bridge id)kSecValueData] = data;
  attributes[(__bridge id)kSecAttrAccessible] = (__bridge id)kSecAttrAccessibleAfterFirstUnlock;

  OSStatus status = SecItemAdd((__bridge CFDictionaryRef)attributes, NULL);
  if (status == errSecDuplicateItem) {
    NSDictionary *update = @{
      (__bridge id)kSecValueData: data,
      (__bridge id)kSecAttrAccessible: (__bridge id)kSecAttrAccessibleAfterFirstUnlock
    };
    status = SecItemUpdate((__bridge CFDictionaryRef)[self queryForKey:key],
                           (__bridge CFDictionaryRef)update);
  }
  if (status != errSecSuccess) {
    reject(@"cloud_keychain_set_failed", [self messageForStatus:status], nil);
    return;
  }
  resolve(nil);
}

RCT_EXPORT_METHOD(removeItem:(NSString *)key
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)
{
  OSStatus status = SecItemDelete((__bridge CFDictionaryRef)[self queryForKey:key]);
  if (status != errSecSuccess && status != errSecItemNotFound) {
    reject(@"cloud_keychain_remove_failed", [self messageForStatus:status], nil);
    return;
  }
  resolve(nil);
}

@end
