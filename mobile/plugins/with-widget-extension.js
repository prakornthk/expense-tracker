/**
 * Config plugin: เพิ่ม WidgetKit extension target ให้แอป iOS ตอน `expo prebuild` (CNG —
 * ไม่มีโฟลเดอร์ ios/ ใน repo, ทุกอย่าง generate จาก app.json + plugin นี้)
 *
 * ทำ 2 อย่าง:
 * 1. withDangerousMod — copy Swift/Info.plist/entitlements templates ไป ios/ExpenseTrackerWidget/
 * 2. withXcodeProject — เพิ่ม target `app_extension` (node-xcode addTarget จัดการ embed
 *    "Copy Files" ลงแอปหลัก + target dependency ให้เอง), build phases, และ build settings
 *    (CODE_SIGN_ENTITLEMENTS, PRODUCT_BUNDLE_IDENTIFIER ฯลฯ)
 *
 * ค่าต้องตรง spec คู่มือ build (docs/native-build-guide.md §3):
 *   bundle id = <bundleIdentifier แอป> + ".widget", App Group = "group." + bundle id แอป
 */
const { withXcodeProject, withDangerousMod } = require("@expo/config-plugins");
const fs = require("fs");
const path = require("path");

const WIDGET_TARGET_NAME = "ExpenseTrackerWidget";
const TEMPLATES_DIR = path.join(__dirname, "expense-widget");
const TEMPLATE_FILES = [
  "ExpenseWidgetBundle.swift",
  "ExpenseWidget.swift",
  "ExpenseTrackerWidget-Info.plist",
  "ExpenseTrackerWidget.entitlements",
];

function widgetOptions(config, options = {}) {
  const bundleId = config.ios?.bundleIdentifier;
  if (!bundleId) {
    throw new Error("with-widget-extension: ios.bundleIdentifier ต้องตั้งใน app.json ก่อน");
  }
  return {
    targetName: WIDGET_TARGET_NAME,
    bundleId: `${bundleId}.widget`,
    appGroup: options.appGroup ?? `group.${bundleId}`,
    deploymentTarget: options.deploymentTarget ?? "17.0",
  };
}

function copyWidgetSources(platformProjectRoot, opts) {
  const targetDir = path.join(platformProjectRoot, WIDGET_TARGET_NAME);
  fs.mkdirSync(targetDir, { recursive: true });
  for (const file of TEMPLATE_FILES) {
    let content = fs.readFileSync(path.join(TEMPLATES_DIR, file), "utf8");
    content = content.replaceAll("__APP_GROUP__", opts.appGroup);
    fs.writeFileSync(path.join(targetDir, file), content);
  }
}

function findExistingTarget(proj, targetName) {
  const section = proj.pbxNativeTargetSection();
  return Object.values(section).find(
    (target) => target && typeof target === "object" && target.name === `"${targetName}"`
  );
}

function setBuildSettings(proj, target, opts) {
  const configList = proj.pbxXCConfigurationList()[target.pbxNativeTarget.buildConfigurationList];
  for (const item of configList.buildConfigurations) {
    const buildConfig = proj.pbxXCBuildConfigurationSection()[item.value];
    buildConfig.buildSettings.CODE_SIGN_ENTITLEMENTS = `${WIDGET_TARGET_NAME}/${WIDGET_TARGET_NAME}.entitlements`;
    buildConfig.buildSettings.SWIFT_VERSION = "5.0";
    buildConfig.buildSettings.TARGETED_DEVICE_FAMILY = '"1,2"';
    buildConfig.buildSettings.IPHONEOS_DEPLOYMENT_TARGET = opts.deploymentTarget;
    buildConfig.buildSettings.CODE_SIGN_STYLE = "Automatic";
  }
}

function addWidgetTarget(proj, opts) {
  if (findExistingTarget(proj, opts.targetName)) return;

  // addTarget('app_extension') — node-xcode เพิ่ม embed CopyFiles phase + target dependency
  // ให้แอปหลักเอง, INFOPLIST_FILE default = "<subfolder>/<subfolder>-Info.plist"
  const target = proj.addTarget(opts.targetName, "app_extension", WIDGET_TARGET_NAME, opts.bundleId);

  // build phase ของ target ใหม่ต้องสร้างเอง (addSourceFile ไม่ generate ให้)
  proj.addBuildPhase([], "PBXSourcesBuildPhase", "Sources", target.uuid);
  proj.addBuildPhase([], "PBXFrameworksBuildPhase", "Frameworks", target.uuid);

  for (const file of ["ExpenseWidgetBundle.swift", "ExpenseWidget.swift"]) {
    // path สัมพัทธ์กับ ios/ (โฟลเดอร์ .xcodeproj อยู่ที่ ios/)
    proj.addSourceFile(`${WIDGET_TARGET_NAME}/${file}`, { target: target.uuid });
  }

  // node-xcode addTarget สั่ง addTargetDependency เอง แต่เจอ pbxproj ของ Expo ที่ยังไม่มี
  // section PBXTargetDependency/PBXContainerItemProxy แล้วเงียบๆ ข้าม (แอปไม่ build widget) —
  // สร้าง section ให้ก่อนแล้วผูก dependency กับแอปหลักอีกครั้ง
  if (!proj.hash.project.objects.PBXTargetDependency) {
    proj.hash.project.objects.PBXTargetDependency = {};
  }
  if (!proj.hash.project.objects.PBXContainerItemProxy) {
    proj.hash.project.objects.PBXContainerItemProxy = {};
  }
  proj.addTargetDependency(proj.getFirstTarget().uuid, [target.uuid]);

  setBuildSettings(proj, target, opts);
}

const withWidgetExtension = (config, options) => {
  const opts = widgetOptions(config, options);

  config = withDangerousMod(config, [
    "ios",
    (modConfig) => {
      copyWidgetSources(modConfig.modRequest.platformProjectRoot, opts);
      return modConfig;
    },
  ]);

  config = withXcodeProject(config, (modConfig) => {
    addWidgetTarget(modConfig.modResults, opts);
    return modConfig;
  });

  return config;
};

module.exports = withWidgetExtension;
