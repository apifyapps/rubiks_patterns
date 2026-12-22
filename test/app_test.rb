ENV['APP_ENV'] = 'test'

require 'minitest/autorun'
require 'rack/test'
require 'json'
require_relative '../app'

class RubikPatternTest < Minitest::Test
  include Rack::Test::Methods

  def app
    RubikPattern
  end

  def teardown
    ENV.delete('PATTERNS_SOURCE')
  end

  def test_home_page_renders_the_cube_and_controls
    get '/'

    assert last_response.ok?
    body = last_response.body
    assert_includes body, '<title>Rubik&#39;s Patterns</title>'
    assert_includes body, 'id="patternName"'
    assert_includes body, 'id="cube"'
    assert_equal 54, body.scan(/class="\w{3} cubie /).length
    assert_includes body, 'class="btn btn-outline-secondary play"'
    assert_includes body, 'src="/javascripts/app.js"'
    refute_includes body, 'yui'
  end

  def test_patterns_come_from_apify_by_default
    get '/'

    assert_includes last_response.body, 'data-patterns-url="http://apify.heroku.com/api/rubiks_cube_patterns.json"'
  end

  def test_patterns_source_can_be_the_mock
    ENV['PATTERNS_SOURCE'] = 'mock'
    get '/'

    assert_includes last_response.body, 'data-patterns-url="/mock/rubiks_cube_patterns.json"'
  end

  def test_patterns_source_can_be_another_url
    ENV['PATTERNS_SOURCE'] = 'https://example.org/patterns.json'
    get '/'

    assert_includes last_response.body, 'data-patterns-url="https://example.org/patterns.json"'
  end

  def test_mock_answers_jsonp_in_the_apify_shape
    get '/mock/rubiks_cube_patterns.json', callback: 'handle'

    assert last_response.ok?
    assert_match %r{application/javascript}, last_response.content_type
    match = last_response.body.match(/\Ahandle\((.*)\);\z/m)
    assert match, 'wrapped in the callback'

    # Like APIfy, the argument is a JSON string that holds the list.
    payload = JSON.parse(match[1])
    assert_kind_of String, payload
    patterns = JSON.parse(payload)
    assert_equal({ 'pattern' => 'Checkerboard' }, patterns[0])
    assert_equal({ 'pattern' => 'R2 L2 F2 B2 U2 D2' }, patterns[1])
    assert patterns.length.even?
  end

  def test_mock_without_callback_is_plain_json
    get '/mock/rubiks_cube_patterns.json'

    assert last_response.ok?
    assert_match %r{application/json}, last_response.content_type
    assert_kind_of Array, JSON.parse(JSON.parse(last_response.body))
  end

  def test_mock_rejects_unsafe_callbacks
    get '/mock/rubiks_cube_patterns.json', callback: 'alert(1)//'

    assert_equal 400, last_response.status
  end

  def test_styles_are_compiled_from_scss
    get '/stylesheets/rubik.css'

    assert last_response.ok?
    assert_match %r{text/css}, last_response.content_type
    assert_match(/\.utl\s*\{\s*transform:\s*rotateX\(90deg\) translate3d\(50px, -100px, 0\);?\s*\}/, last_response.body)
    refute_includes last_response.body, '-moz-'
  end

  def test_unknown_stylesheet_is_not_found
    get '/stylesheets/missing.css'

    assert_equal 404, last_response.status
  end
end
