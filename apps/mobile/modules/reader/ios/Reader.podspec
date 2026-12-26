Pod::Spec.new do |s|
  s.name           = 'Reader'
  s.version        = '1.0.0'
  s.summary        = 'Reads statements and bills on the phone'
  s.author         = 'Nested Flow'
  s.homepage       = 'https://nested-flow.skrally.workers.dev'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true
  s.frameworks     = 'PDFKit', 'Vision'
  s.dependency 'ExpoModulesCore'
  s.source_files   = '*.swift'
end
