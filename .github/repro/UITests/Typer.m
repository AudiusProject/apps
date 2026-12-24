#import <Foundation/Foundation.h>

@interface NSObject (TyperPrivate)
- (id)initForTextInput;
- (void)typeText:(NSString *)text atOffset:(double)offset typingSpeed:(unsigned long long)speed shouldRedact:(BOOL)redact;
- (id)initWithName:(NSString *)name;
- (id)initWithName:(NSString *)name interfaceOrientation:(long long)orientation;
- (void)addPointerEventPath:(id)path;
- (BOOL)synthesizeWithError:(NSError **)error;
@end

@interface Typer : NSObject
+ (NSString *)type:(NSString *)text;
@end

@implementation Typer
+ (NSString *)type:(NSString *)text {
  @try {
    id path = [[NSClassFromString(@"XCPointerEventPath") alloc] initForTextInput];
    [path typeText:text atOffset:0 typingSpeed:20 shouldRedact:NO];
    Class cls = NSClassFromString(@"XCSynthesizedEventRecord");
    id record = [cls instancesRespondToSelector:@selector(initWithName:)] ? [[cls alloc] initWithName:@"Type"] : [[cls alloc] initWithName:@"Type" interfaceOrientation:1];
    [record addPointerEventPath:path];
    NSError *error = nil;
    BOOL ok = [record synthesizeWithError:&error];
    return [NSString stringWithFormat:@"typed %d %@", ok, error.localizedDescription ?: @""];
  } @catch (NSException *e) {
    return [NSString stringWithFormat:@"typing threw %@", e.reason];
  }
}
@end
